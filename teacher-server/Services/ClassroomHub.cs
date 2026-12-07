using System.Collections.Concurrent;
using System.Net;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using SegelBot.Server.Models;

namespace SegelBot.Server.Services;

public sealed class ClassroomHub
{
    private sealed class SocketConnection
    {
        public WebSocket Socket { get; }
        public SemaphoreSlim SendLock { get; } = new(1, 1);

        public SocketConnection(WebSocket socket)
        {
            Socket = socket;
        }

        public async Task SendJsonAsync(object payload)
        {
            if (Socket.State != WebSocketState.Open) return;

            var json = JsonSerializer.Serialize(payload);
            var bytes = Encoding.UTF8.GetBytes(json);

            await SendLock.WaitAsync();
            try
            {
                if (Socket.State == WebSocketState.Open)
                {
                    await Socket.SendAsync(
                        new ArraySegment<byte>(bytes),
                        WebSocketMessageType.Text,
                        endOfMessage: true,
                        CancellationToken.None);
                }
            }
            catch
            {
                // Ignore closed/broken pipes
            }
            finally
            {
                SendLock.Release();
            }
        }
    }

    private sealed class ConnectedStudent
    {
        public SocketConnection Conn { get; init; } = null!;
        public StudentRecord Record { get; init; } = null!;
    }

    private sealed class ConnectedTeacher
    {
        public string Id { get; } = Guid.NewGuid().ToString();
        public SocketConnection Conn { get; init; } = null!;
        public bool IsLocal { get; init; }
    }

    private readonly ConcurrentDictionary<string, ConnectedStudent> _students = new();
    private readonly ConcurrentDictionary<string, StudentRecord> _knownStudents = new();
    private readonly ConcurrentDictionary<string, ConnectedTeacher> _teachers = new();

    private readonly AnnouncementStore _store;
    private readonly ServerConfig _config;

    public ClassroomHub(AnnouncementStore store, ServerConfig config)
    {
        _store = store;
        _config = config;
    }

    public async Task HandleStudentWebSocketAsync(HttpContext ctx, WebSocket ws)
    {
        var ip = ExtractClientIp(ctx.Connection.RemoteIpAddress);
        var conn = new SocketConnection(ws);
        string? registeredId = null;

        try
        {
            await ReceiveMessagesAsync(ws, async text =>
            {
                StudentInboundMessage? msg;
                try
                {
                    msg = JsonSerializer.Deserialize<StudentInboundMessage>(text);
                }
                catch
                {
                    return;
                }

                if (msg is null) return;

                if (msg.Type == "ping")
                {
                    if (registeredId is not null && _students.TryGetValue(registeredId, out var pingEntry))
                    {
                        pingEntry.Record.LastSeenAt = DateTimeOffset.UtcNow.ToString("O");
                    }
                    await conn.SendJsonAsync(new { type = "pong" });
                    return;
                }

                if (msg.Type == "register")
                {
                    var machineName = Truncate((msg.MachineName ?? "Unknown-PC").Trim(), 80);
                    var username = Truncate((msg.Username ?? "student").Trim(), 80);
                    var clientId = NormalizeClientId(msg.ClientId, machineName, username);
                    var now = DateTimeOffset.UtcNow.ToString("O");

                    if (_students.TryGetValue(clientId, out var prev) && !ReferenceEquals(prev.Conn.Socket, ws))
                    {
                        try
                        {
                            if (prev.Conn.Socket.State == WebSocketState.Open)
                            {
                                await prev.Conn.Socket.CloseAsync(
                                    WebSocketCloseStatus.NormalClosure,
                                    "Replaced by newer connection",
                                    CancellationToken.None);
                            }
                        }
                        catch
                        {
                            // ignore
                        }
                    }

                    var record = new StudentRecord
                    {
                        ClientId = clientId,
                        MachineName = machineName,
                        Username = username,
                        DisplayName = $"{machineName} ({username})",
                        Ip = ip,
                        OsVersion = msg.OsVersion,
                        AppVersion = msg.AppVersion,
                        Online = true,
                        ConnectedAt = now,
                        LastSeenAt = now,
                    };

                    registeredId = clientId;
                    _students[clientId] = new ConnectedStudent { Conn = conn, Record = record };
                    _knownStudents[clientId] = record;

                    await conn.SendJsonAsync(new
                    {
                        type = "registered",
                        clientId,
                        serverTime = now,
                    });

                    var active = _store.GetActiveAnnouncement();
                    if (active is not null && _store.ShouldDeliverOnConnect(active, clientId))
                    {
                        _store.RecordRecipientJoined(active.Id, record);
                        await conn.SendJsonAsync(new
                        {
                            type = "announcement",
                            announcement = active.ToPayload(),
                        });
                    }

                    await BroadcastTeacherStateAsync();
                    return;
                }

                if (registeredId is null || !_students.TryGetValue(registeredId, out var current)) return;
                current.Record.LastSeenAt = DateTimeOffset.UtcNow.ToString("O");

                if (msg.Type == "delivered" && !string.IsNullOrWhiteSpace(msg.AnnouncementId))
                {
                    if (_store.RecordDelivered(msg.AnnouncementId, current.Record))
                    {
                        await BroadcastTeacherStateAsync();
                    }
                }
                else if (msg.Type == "confirm" && !string.IsNullOrWhiteSpace(msg.AnnouncementId))
                {
                    if (_store.RecordConfirmed(msg.AnnouncementId, current.Record))
                    {
                        await BroadcastTeacherStateAsync();
                    }
                }
            }, ctx.RequestAborted);
        }
        finally
        {
            if (registeredId is not null &&
                _students.TryGetValue(registeredId, out var entry) &&
                ReferenceEquals(entry.Conn.Socket, ws))
            {
                _students.TryRemove(registeredId, out _);
                if (_knownStudents.TryGetValue(registeredId, out var known))
                {
                    known.Online = false;
                    known.LastSeenAt = DateTimeOffset.UtcNow.ToString("O");
                }
                await BroadcastTeacherStateAsync();
            }
        }
    }

    public async Task HandleTeacherWebSocketAsync(HttpContext ctx, WebSocket ws)
    {
        var teacher = new ConnectedTeacher
        {
            Conn = new SocketConnection(ws),
            IsLocal = ServerConfig.IsLocalhost(ctx.Connection.RemoteIpAddress),
        };

        _teachers[teacher.Id] = teacher;
        try
        {
            await SendTeacherStateAsync(teacher);
            await ReceiveMessagesAsync(ws, _ => Task.CompletedTask, ctx.RequestAborted);
        }
        finally
        {
            _teachers.TryRemove(teacher.Id, out _);
        }
    }

    public List<StudentRecord> GetStudentsSnapshot()
    {
        return _knownStudents.Values
            .OrderByDescending(s => s.Online)
            .ThenBy(s => s.DisplayName, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public List<StudentRecord> GetOnlineStudents() =>
        _students.Values.Select(s => s.Record).ToList();

    public ServerInfoDto GetServerInfo(bool includePassword) => new()
    {
        Hostname = Environment.MachineName,
        Ips = ServerConfig.GetLocalIPv4Addresses(),
        Port = _config.Port,
        DiscoveryPort = _config.DiscoveryPort,
        TeacherPassword = includePassword ? _config.TeacherPassword : null,
    };

    public async Task<AnnouncementRecord> BroadcastAnnouncementAsync(
        string title,
        string message,
        string priority,
        string direction,
        bool requireConfirm,
        bool deliverToLateJoiners,
        string targetMode,
        IReadOnlyList<string>? targetClientIds)
    {
        HashSet<string>? targetSet = null;
        List<StudentRecord> targetStudents;

        if (string.Equals(targetMode, "selected", StringComparison.Ordinal) &&
            targetClientIds is { Count: > 0 })
        {
            targetSet = new HashSet<string>(targetClientIds, StringComparer.Ordinal);
            targetStudents = new List<StudentRecord>();
            foreach (var id in targetSet)
            {
                if (_students.TryGetValue(id, out var online))
                {
                    targetStudents.Add(online.Record);
                }
                else if (_knownStudents.TryGetValue(id, out var known))
                {
                    targetStudents.Add(known);
                }
            }
        }
        else
        {
            targetMode = "all";
            targetStudents = GetOnlineStudents();
        }

        var record = _store.CreateAnnouncement(
            title,
            message,
            priority,
            direction,
            requireConfirm,
            deliverToLateJoiners,
            targetMode,
            targetStudents,
            out var previousActiveId);

        var students = _students.ToList();

        if (!string.IsNullOrEmpty(previousActiveId))
        {
            var dismissTasks = students.Select(kvp => kvp.Value.Conn.SendJsonAsync(new
            {
                type = "dismiss",
                announcementId = previousActiveId,
            }));
            await Task.WhenAll(dismissTasks);
        }

        var payload = record.ToPayload();
        var sendTasks = students
            .Where(kvp => targetSet is null || targetSet.Contains(kvp.Key))
            .Select(kvp => kvp.Value.Conn.SendJsonAsync(new
            {
                type = "announcement",
                announcement = payload,
            }));
        await Task.WhenAll(sendTasks);

        await BroadcastTeacherStateAsync();
        return record;
    }

    public async Task<int?> ResendPendingAnnouncementAsync(string announcementId)
    {
        var record = _store.GetActiveById(announcementId);
        if (record is null) return null;

        var isSelected = string.Equals(record.TargetMode, "selected", StringComparison.Ordinal);
        var payload = record.ToPayload();
        var tasks = new List<Task>();
        var count = 0;

        foreach (var (clientId, student) in _students)
        {
            if (isSelected && !_store.IsRecipient(record, clientId))
            {
                continue;
            }

            if (!_store.IsConfirmed(record, clientId))
            {
                _store.RecordRecipientJoined(record.Id, student.Record);
                tasks.Add(student.Conn.SendJsonAsync(new
                {
                    type = "announcement",
                    announcement = payload,
                }));
                count++;
            }
        }

        await Task.WhenAll(tasks);
        await BroadcastTeacherStateAsync();
        return count;
    }

    public async Task<AnnouncementRecord?> DismissAnnouncementAsync(string announcementId)
    {
        var dismissed = _store.DismissAnnouncement(announcementId);
        if (dismissed is null) return null;

        var tasks = _students.Values.Select(s => s.Conn.SendJsonAsync(new
        {
            type = "dismiss",
            announcementId,
        }));
        await Task.WhenAll(tasks);

        await BroadcastTeacherStateAsync();
        return dismissed;
    }

    public async Task ClearHistoryAsync()
    {
        _store.ClearHistory();
        await BroadcastTeacherStateAsync();
    }

    private Task BroadcastTeacherStateAsync()
    {
        var tasks = _teachers.Values.Select(SendTeacherStateAsync);
        return Task.WhenAll(tasks);
    }

    private Task SendTeacherStateAsync(ConnectedTeacher teacher)
    {
        var msg = new TeacherStateMessage
        {
            Students = GetStudentsSnapshot(),
            Announcements = _store.GetAllSnapshot(),
            ActiveAnnouncementId = _store.GetActiveAnnouncementId(),
            ServerInfo = GetServerInfo(teacher.IsLocal),
        };
        return teacher.Conn.SendJsonAsync(msg);
    }

    private static async Task ReceiveMessagesAsync(
        WebSocket ws,
        Func<string, Task> onTextMessage,
        CancellationToken ct)
    {
        var buffer = new byte[8192];
        using var ms = new MemoryStream();

        while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
        {
            ms.SetLength(0);
            WebSocketReceiveResult result;
            try
            {
                do
                {
                    result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), ct);
                    if (result.MessageType == WebSocketMessageType.Close)
                    {
                        return;
                    }
                    ms.Write(buffer, 0, result.Count);
                } while (!result.EndOfMessage);
            }
            catch
            {
                return;
            }

            if (result.MessageType == WebSocketMessageType.Text)
            {
                var text = Encoding.UTF8.GetString(ms.ToArray());
                await onTextMessage(text);
            }
        }
    }

    private static string NormalizeClientId(string? rawId, string machineName, string username)
    {
        if (!string.IsNullOrWhiteSpace(rawId))
        {
            return Truncate(rawId.Trim(), 120);
        }
        return $"{machineName.ToLowerInvariant()}::{username.ToLowerInvariant()}";
    }

    private static string ExtractClientIp(IPAddress? ip)
    {
        if (ip is null) return "unknown";
        if (ip.IsIPv4MappedToIPv6) return ip.MapToIPv4().ToString();
        return ip.ToString();
    }

    private static string Truncate(string input, int maxLen) =>
        input.Length <= maxLen ? input : input[..maxLen];
}
