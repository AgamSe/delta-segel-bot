using System.Text.Json.Serialization;

namespace SegelBot.Server.Models;

public sealed class StudentRecord
{
    [JsonPropertyName("clientId")]
    public string ClientId { get; set; } = string.Empty;

    [JsonPropertyName("machineName")]
    public string MachineName { get; set; } = string.Empty;

    [JsonPropertyName("username")]
    public string Username { get; set; } = string.Empty;

    [JsonPropertyName("displayName")]
    public string DisplayName { get; set; } = string.Empty;

    [JsonPropertyName("ip")]
    public string Ip { get; set; } = string.Empty;

    [JsonPropertyName("osVersion")]
    public string? OsVersion { get; set; }

    [JsonPropertyName("appVersion")]
    public string? AppVersion { get; set; }

    [JsonPropertyName("online")]
    public bool Online { get; set; }

    [JsonPropertyName("connectedAt")]
    public string ConnectedAt { get; set; } = string.Empty;

    [JsonPropertyName("lastSeenAt")]
    public string LastSeenAt { get; set; } = string.Empty;
}

public sealed class StudentAck
{
    [JsonPropertyName("clientId")]
    public string ClientId { get; set; } = string.Empty;

    [JsonPropertyName("machineName")]
    public string MachineName { get; set; } = string.Empty;

    [JsonPropertyName("username")]
    public string Username { get; set; } = string.Empty;

    [JsonPropertyName("displayName")]
    public string DisplayName { get; set; } = string.Empty;

    [JsonPropertyName("deliveredAt")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? DeliveredAt { get; set; }

    [JsonPropertyName("confirmedAt")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? ConfirmedAt { get; set; }
}

public sealed class AnnouncementPayload
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("message")]
    public string Message { get; set; } = string.Empty;

    [JsonPropertyName("priority")]
    public string Priority { get; set; } = "normal";

    [JsonPropertyName("direction")]
    public string Direction { get; set; } = "auto";

    [JsonPropertyName("requireConfirm")]
    public bool RequireConfirm { get; set; } = true;

    [JsonPropertyName("createdAt")]
    public string CreatedAt { get; set; } = string.Empty;
}

public sealed class AnnouncementRecord
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("message")]
    public string Message { get; set; } = string.Empty;

    [JsonPropertyName("priority")]
    public string Priority { get; set; } = "normal";

    [JsonPropertyName("direction")]
    public string Direction { get; set; } = "auto";

    [JsonPropertyName("requireConfirm")]
    public bool RequireConfirm { get; set; } = true;

    [JsonPropertyName("createdAt")]
    public string CreatedAt { get; set; } = string.Empty;

    [JsonPropertyName("active")]
    public bool Active { get; set; }

    [JsonPropertyName("targetMode")]
    public string TargetMode { get; set; } = "all";

    [JsonPropertyName("targetClientIds")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public List<string>? TargetClientIds { get; set; }

    [JsonPropertyName("deliverToLateJoiners")]
    public bool DeliverToLateJoiners { get; set; } = true;

    [JsonPropertyName("dismissedAt")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? DismissedAt { get; set; }

    [JsonPropertyName("targetCount")]
    public int TargetCount { get; set; }

    [JsonPropertyName("recipients")]
    public Dictionary<string, StudentAck> Recipients { get; set; } = new();

    public AnnouncementPayload ToPayload() => new()
    {
        Id = Id,
        Title = Title,
        Message = Message,
        Priority = Priority,
        Direction = Direction,
        RequireConfirm = RequireConfirm,
        CreatedAt = CreatedAt,
    };
}

public sealed class ServerInfoDto
{
    [JsonPropertyName("hostname")]
    public string Hostname { get; set; } = string.Empty;

    [JsonPropertyName("ips")]
    public List<string> Ips { get; set; } = new();

    [JsonPropertyName("port")]
    public int Port { get; set; }

    [JsonPropertyName("discoveryPort")]
    public int DiscoveryPort { get; set; }

    [JsonPropertyName("teacherPassword")]
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? TeacherPassword { get; set; }
}

public sealed class TeacherStateMessage
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = "state";

    [JsonPropertyName("students")]
    public List<StudentRecord> Students { get; set; } = new();

    [JsonPropertyName("announcements")]
    public List<AnnouncementRecord> Announcements { get; set; } = new();

    [JsonPropertyName("activeAnnouncementId")]
    public string? ActiveAnnouncementId { get; set; }

    [JsonPropertyName("serverInfo")]
    public ServerInfoDto ServerInfo { get; set; } = new();
}

public sealed class StudentInboundMessage
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    [JsonPropertyName("clientId")]
    public string? ClientId { get; set; }

    [JsonPropertyName("machineName")]
    public string? MachineName { get; set; }

    [JsonPropertyName("username")]
    public string? Username { get; set; }

    [JsonPropertyName("osVersion")]
    public string? OsVersion { get; set; }

    [JsonPropertyName("appVersion")]
    public string? AppVersion { get; set; }

    [JsonPropertyName("announcementId")]
    public string? AnnouncementId { get; set; }
}

public sealed class CreateAnnouncementRequest
{
    [JsonPropertyName("title")]
    public string? Title { get; set; }

    [JsonPropertyName("message")]
    public string? Message { get; set; }

    [JsonPropertyName("priority")]
    public string? Priority { get; set; }

    [JsonPropertyName("direction")]
    public string? Direction { get; set; }

    [JsonPropertyName("requireConfirm")]
    public bool? RequireConfirm { get; set; }

    [JsonPropertyName("deliverToLateJoiners")]
    public bool? DeliverToLateJoiners { get; set; }

    [JsonPropertyName("targetMode")]
    public string? TargetMode { get; set; }

    [JsonPropertyName("targetClientIds")]
    public List<string>? TargetClientIds { get; set; }
}

public sealed class VerifyAuthRequest
{
    [JsonPropertyName("password")]
    public string? Password { get; set; }

    [JsonPropertyName("pin")]
    public string? Pin { get; set; }
}
