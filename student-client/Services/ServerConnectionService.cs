using System.IO;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using SegelBot.Student.Config;
using SegelBot.Student.Models;

namespace SegelBot.Student.Services;

public sealed class ServerConnectionService : IDisposable
{
    private readonly ClientConfig _config;
    private readonly LanDiscoveryService _discovery = new();
    private readonly CancellationTokenSource _cts = new();
    private readonly SemaphoreSlim _sendLock = new(1, 1);

    private ClientWebSocket? _socket;
    private Uri? _lastKnownUri;

    public event Action<string>? StatusChanged;
    public event Action<AnnouncementDto>? AnnouncementReceived;
    public event Action<string>? AnnouncementDismissed;

    public ServerConnectionService(ClientConfig config)
    {
        _config = config;
    }

    public void Start()
    {
        _ = Task.Run(() => RunLoopAsync(_cts.Token));
    }

    public async Task ForceReconnectAsync()
    {
        var current = _socket;
        if (current is not null && current.State == WebSocketState.Open)
        {
            try
            {
                await current.CloseAsync(WebSocketCloseStatus.NormalClosure, "Reconnect requested", CancellationToken.None);
            }
            catch
            {
                // ignore
            }
        }
    }

    public Task SendDeliveredAsync(string announcementId)
    {
        return SendJsonAsync(new
        {
            type = "delivered",
            announcementId,
        });
    }

    public Task SendConfirmAsync(string announcementId)
    {
        return SendJsonAsync(new
        {
            type = "confirm",
            announcementId,
        });
    }

    private async Task RunLoopAsync(CancellationToken ct)
    {
        var backoffSeconds = 2;

        while (!ct.IsCancellationRequested)
        {
            try
            {
                var uri = await ResolveServerUriAsync(ct);
                if (uri is null)
                {
                    StatusChanged?.Invoke("Searching for teacher server...");
                    await Task.Delay(TimeSpan.FromSeconds(3), ct);
                    continue;
                }

                StatusChanged?.Invoke($"Connecting to {uri.Host}:{uri.Port}...");

                using var ws = new ClientWebSocket();
                ws.Options.KeepAliveInterval = TimeSpan.FromSeconds(15);

                using var connectCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                connectCts.CancelAfter(TimeSpan.FromSeconds(8));
                await ws.ConnectAsync(uri, connectCts.Token);

                _socket = ws;
                _lastKnownUri = uri;
                backoffSeconds = 2;

                await SendRegisterAsync(ws, ct);
                StatusChanged?.Invoke($"Connected ({uri.Host}:{uri.Port})");

                await ReceiveLoopAsync(ws, ct);
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                break;
            }
            catch
            {
                // Clear cached auto-discovered URI on failure so DHCP IP changes recover automatically
                if (IsAutoDiscovery())
                {
                    _lastKnownUri = null;
                }
            }
            finally
            {
                _socket = null;
            }

            StatusChanged?.Invoke($"Reconnecting in {backoffSeconds}s...");
            try
            {
                await Task.Delay(TimeSpan.FromSeconds(backoffSeconds), ct);
            }
            catch (OperationCanceledException)
            {
                break;
            }

            backoffSeconds = Math.Min(backoffSeconds * 2, 10);
        }
    }

    private bool IsAutoDiscovery()
    {
        return string.IsNullOrWhiteSpace(_config.ServerUrl) ||
               _config.ServerUrl.Equals("auto", StringComparison.OrdinalIgnoreCase);
    }

    private async Task<Uri?> ResolveServerUriAsync(CancellationToken ct)
    {
        if (!IsAutoDiscovery())
        {
            return ClientConfig.ToStudentWebSocketUri(_config.ServerUrl, _config.DefaultServerPort);
        }

        if (_lastKnownUri is not null)
        {
            return _lastKnownUri;
        }

        return await _discovery.DiscoverServerAsync(_config.DiscoveryPort, ct);
    }

    private async Task SendRegisterAsync(ClientWebSocket ws, CancellationToken ct)
    {
        var machineName = Environment.MachineName;
        var username = Environment.UserName;
        var clientId = $"{machineName.ToLowerInvariant()}::{username.ToLowerInvariant()}";

        var payload = new
        {
            type = "register",
            clientId,
            machineName,
            username,
            osVersion = Environment.OSVersion.VersionString,
            appVersion = "1.0.0",
        };

        await SendJsonInternalAsync(ws, payload, ct);
    }

    private async Task ReceiveLoopAsync(ClientWebSocket ws, CancellationToken ct)
    {
        var buffer = new byte[8192];
        using var ms = new MemoryStream();

        while (ws.State == WebSocketState.Open && !ct.IsCancellationRequested)
        {
            ms.SetLength(0);
            WebSocketReceiveResult result;

            do
            {
                result = await ws.ReceiveAsync(new ArraySegment<byte>(buffer), ct);
                if (result.MessageType == WebSocketMessageType.Close)
                {
                    return;
                }

                ms.Write(buffer, 0, result.Count);
            } while (!result.EndOfMessage);

            if (result.MessageType != WebSocketMessageType.Text) continue;

            var text = Encoding.UTF8.GetString(ms.ToArray());
            InboundServerMessage? message;
            try
            {
                message = JsonSerializer.Deserialize<InboundServerMessage>(text);
            }
            catch
            {
                continue;
            }

            if (message is null) continue;

            if (message.Type == "announcement" && message.Announcement is not null)
            {
                AnnouncementReceived?.Invoke(message.Announcement);
            }
            else if (message.Type == "dismiss" && !string.IsNullOrWhiteSpace(message.AnnouncementId))
            {
                AnnouncementDismissed?.Invoke(message.AnnouncementId);
            }
        }
    }

    private async Task SendJsonAsync(object payload)
    {
        var ws = _socket;
        if (ws is null || ws.State != WebSocketState.Open) return;

        try
        {
            await SendJsonInternalAsync(ws, payload, _cts.Token);
        }
        catch
        {
            // Ignore transient send failures
        }
    }

    private async Task SendJsonInternalAsync(ClientWebSocket ws, object payload, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(payload);
        var bytes = Encoding.UTF8.GetBytes(json);

        await _sendLock.WaitAsync(ct);
        try
        {
            if (ws.State == WebSocketState.Open)
            {
                await ws.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, ct);
            }
        }
        finally
        {
            _sendLock.Release();
        }
    }

    public void Dispose()
    {
        _cts.Cancel();
        _socket?.Dispose();
        _cts.Dispose();
        _sendLock.Dispose();
    }
}
