using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using SegelBot.Server.Models;

namespace SegelBot.Server.Services;

public sealed class AnnouncementStore
{
    private const int MaxHistory = 100;

    private readonly object _lock = new();
    private readonly string _filePath;
    private readonly JsonSerializerOptions _jsonOptions = new()
    {
        WriteIndented = true,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private List<AnnouncementRecord> _announcements = new();
    private string? _activeAnnouncementId;

    private sealed class PersistedData
    {
        [JsonPropertyName("announcements")]
        public List<AnnouncementRecord>? Announcements { get; set; }

        [JsonPropertyName("activeAnnouncementId")]
        public string? ActiveAnnouncementId { get; set; }
    }

    public AnnouncementStore(ServerConfig config)
    {
        Directory.CreateDirectory(config.DataDir);
        _filePath = Path.Combine(config.DataDir, "announcements.json");
        Load();
    }

    private void Load()
    {
        if (!File.Exists(_filePath)) return;

        try
        {
            var raw = File.ReadAllText(_filePath, Encoding.UTF8);
            var parsed = JsonSerializer.Deserialize<PersistedData>(raw);
            if (parsed?.Announcements is not null)
            {
                _announcements = parsed.Announcements;
            }
            _activeAnnouncementId = parsed?.ActiveAnnouncementId;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[store] Warning: could not load announcements.json ({ex.Message}), starting fresh.");
        }
    }

    private void SaveUnsafe()
    {
        var payload = new PersistedData
        {
            Announcements = _announcements.Take(MaxHistory).ToList(),
            ActiveAnnouncementId = _activeAnnouncementId,
        };

        var tmpPath = $"{_filePath}.tmp";
        var json = JsonSerializer.Serialize(payload, _jsonOptions);
        File.WriteAllText(tmpPath, json, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        File.Move(tmpPath, _filePath, overwrite: true);
    }

    public List<AnnouncementRecord> GetAllSnapshot()
    {
        lock (_lock)
        {
            var json = JsonSerializer.Serialize(_announcements);
            return JsonSerializer.Deserialize<List<AnnouncementRecord>>(json) ?? new();
        }
    }

    public AnnouncementRecord? GetActiveAnnouncement()
    {
        lock (_lock)
        {
            if (string.IsNullOrEmpty(_activeAnnouncementId)) return null;
            var found = _announcements.FirstOrDefault(a => a.Id == _activeAnnouncementId);
            return found is { Active: true } ? found : null;
        }
    }

    public string? GetActiveAnnouncementId()
    {
        lock (_lock)
        {
            return GetActiveAnnouncement()?.Id;
        }
    }

    public AnnouncementRecord CreateAnnouncement(
        string title,
        string message,
        string priority,
        string direction,
        bool requireConfirm,
        bool deliverToLateJoiners,
        string targetMode,
        IReadOnlyList<StudentRecord> targetStudents,
        out string? previousActiveId)
    {
        lock (_lock)
        {
            var now = DateTimeOffset.UtcNow.ToString("O");
            previousActiveId = GetActiveAnnouncement()?.Id;

            foreach (var item in _announcements)
            {
                if (item.Active)
                {
                    item.Active = false;
                    item.DismissedAt ??= now;
                }
            }

            var recipients = new Dictionary<string, StudentAck>();
            foreach (var student in targetStudents)
            {
                recipients[student.ClientId] = new StudentAck
                {
                    ClientId = student.ClientId,
                    MachineName = student.MachineName,
                    Username = student.Username,
                    DisplayName = student.DisplayName,
                };
            }

            var isSelected = string.Equals(targetMode, "selected", StringComparison.Ordinal);

            var record = new AnnouncementRecord
            {
                Id = Guid.NewGuid().ToString(),
                Title = title.Trim(),
                Message = message.Trim(),
                Priority = priority,
                Direction = direction,
                RequireConfirm = requireConfirm,
                TargetMode = isSelected ? "selected" : "all",
                TargetClientIds = isSelected ? targetStudents.Select(s => s.ClientId).ToList() : null,
                DeliverToLateJoiners = !isSelected && deliverToLateJoiners,
                CreatedAt = now,
                Active = true,
                TargetCount = targetStudents.Count,
                Recipients = recipients,
            };

            _announcements.Insert(0, record);
            if (_announcements.Count > MaxHistory)
            {
                _announcements = _announcements.Take(MaxHistory).ToList();
            }

            _activeAnnouncementId = record.Id;
            SaveUnsafe();
            return record;
        }
    }

    public bool RecordRecipientJoined(string announcementId, StudentRecord student)
    {
        lock (_lock)
        {
            var record = _announcements.FirstOrDefault(a => a.Id == announcementId);
            if (record is null || !record.Active) return false;

            if (!record.Recipients.ContainsKey(student.ClientId))
            {
                record.Recipients[student.ClientId] = new StudentAck
                {
                    ClientId = student.ClientId,
                    MachineName = student.MachineName,
                    Username = student.Username,
                    DisplayName = student.DisplayName,
                };
                record.TargetCount = record.Recipients.Count;
                SaveUnsafe();
                return true;
            }
            return false;
        }
    }

    public bool RecordDelivered(string announcementId, StudentRecord student)
    {
        lock (_lock)
        {
            var record = _announcements.FirstOrDefault(a => a.Id == announcementId);
            if (record is null) return false;

            var now = DateTimeOffset.UtcNow.ToString("O");
            if (record.Recipients.TryGetValue(student.ClientId, out var existing))
            {
                if (!string.IsNullOrEmpty(existing.DeliveredAt)) return false;
                existing.DeliveredAt = now;
            }
            else
            {
                record.Recipients[student.ClientId] = new StudentAck
                {
                    ClientId = student.ClientId,
                    MachineName = student.MachineName,
                    Username = student.Username,
                    DisplayName = student.DisplayName,
                    DeliveredAt = now,
                };
                record.TargetCount = record.Recipients.Count;
            }

            SaveUnsafe();
            return true;
        }
    }

    public bool RecordConfirmed(string announcementId, StudentRecord student)
    {
        lock (_lock)
        {
            var record = _announcements.FirstOrDefault(a => a.Id == announcementId);
            if (record is null) return false;

            var now = DateTimeOffset.UtcNow.ToString("O");
            if (record.Recipients.TryGetValue(student.ClientId, out var existing))
            {
                if (!string.IsNullOrEmpty(existing.ConfirmedAt)) return false;
                existing.DeliveredAt ??= now;
                existing.ConfirmedAt = now;
            }
            else
            {
                record.Recipients[student.ClientId] = new StudentAck
                {
                    ClientId = student.ClientId,
                    MachineName = student.MachineName,
                    Username = student.Username,
                    DisplayName = student.DisplayName,
                    DeliveredAt = now,
                    ConfirmedAt = now,
                };
                record.TargetCount = record.Recipients.Count;
            }

            SaveUnsafe();
            return true;
        }
    }

    public AnnouncementRecord? DismissAnnouncement(string announcementId)
    {
        lock (_lock)
        {
            var record = _announcements.FirstOrDefault(a => a.Id == announcementId);
            if (record is null) return null;

            if (record.Active)
            {
                record.Active = false;
                record.DismissedAt = DateTimeOffset.UtcNow.ToString("O");
            }
            if (_activeAnnouncementId == announcementId)
            {
                _activeAnnouncementId = null;
            }

            SaveUnsafe();
            return record;
        }
    }

    public AnnouncementRecord? GetActiveById(string announcementId)
    {
        lock (_lock)
        {
            var record = _announcements.FirstOrDefault(a => a.Id == announcementId);
            return record is { Active: true } ? record : null;
        }
    }

    public bool ShouldDeliverOnConnect(AnnouncementRecord active, string clientId)
    {
        lock (_lock)
        {
            if (!active.Active) return false;
            if (active.Recipients.TryGetValue(clientId, out var ack))
            {
                return string.IsNullOrEmpty(ack.ConfirmedAt);
            }
            return !string.Equals(active.TargetMode, "selected", StringComparison.Ordinal) &&
                   active.DeliverToLateJoiners;
        }
    }

    public bool IsRecipient(AnnouncementRecord record, string clientId)
    {
        lock (_lock)
        {
            return record.Recipients.ContainsKey(clientId);
        }
    }

    public bool IsConfirmed(AnnouncementRecord record, string clientId)
    {
        lock (_lock)
        {
            return record.Recipients.TryGetValue(clientId, out var ack) &&
                   !string.IsNullOrEmpty(ack.ConfirmedAt);
        }
    }

    public void ClearHistory()
    {
        lock (_lock)
        {
            var active = GetActiveAnnouncement();
            _announcements = active is not null ? new List<AnnouncementRecord> { active } : new List<AnnouncementRecord>();
            SaveUnsafe();
        }
    }
}
