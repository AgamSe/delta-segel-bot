using System.Text.Json.Serialization;

namespace SegelBot.Student.Models;

public sealed class AnnouncementDto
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

public sealed class InboundServerMessage
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    [JsonPropertyName("clientId")]
    public string? ClientId { get; set; }

    [JsonPropertyName("announcementId")]
    public string? AnnouncementId { get; set; }

    [JsonPropertyName("announcement")]
    public AnnouncementDto? Announcement { get; set; }
}

public sealed class DiscoveryReply
{
    [JsonPropertyName("service")]
    public string Service { get; set; } = string.Empty;

    [JsonPropertyName("port")]
    public int Port { get; set; }

    [JsonPropertyName("hostname")]
    public string? Hostname { get; set; }
}
