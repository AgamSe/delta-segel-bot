using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace SegelBot.Student.Config;

public sealed class ClientConfig
{
    [JsonPropertyName("serverUrl")]
    public string ServerUrl { get; set; } = "auto";

    [JsonPropertyName("discoveryPort")]
    public int DiscoveryPort { get; set; } = 3848;

    [JsonPropertyName("defaultServerPort")]
    public int DefaultServerPort { get; set; } = 3847;

    [JsonPropertyName("playSound")]
    public bool PlaySound { get; set; } = true;

    public static ClientConfig Load(string[] args)
    {
        var config = new ClientConfig();

        var candidates = new[]
        {
            Path.Combine(AppContext.BaseDirectory, "config.json"),
            Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
                "SegelBot",
                "config.json"
            ),
            Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "SegelBot",
                "config.json"
            ),
        };

        foreach (var path in candidates)
        {
            if (!File.Exists(path)) continue;
            try
            {
                var json = File.ReadAllText(path);
                var loaded = JsonSerializer.Deserialize<ClientConfig>(json);
                if (loaded is not null)
                {
                    config = loaded;
                    break;
                }
            }
            catch
            {
                // Fall back to next candidate or defaults
            }
        }

        // CLI override: --server http://192.168.1.50:3847
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals("--server", StringComparison.OrdinalIgnoreCase))
            {
                config.ServerUrl = args[i + 1].Trim();
            }
            else if (
                args[i].Equals("--discovery-port", StringComparison.OrdinalIgnoreCase) &&
                int.TryParse(args[i + 1], out var port))
            {
                config.DiscoveryPort = port;
            }
        }

        return config;
    }

    public static Uri ToStudentWebSocketUri(string serverUrl, int defaultPort)
    {
        var raw = serverUrl.Trim().TrimEnd('/');
        if (!raw.Contains("://", StringComparison.Ordinal))
        {
            raw = $"http://{raw}";
        }

        var builder = new UriBuilder(raw);
        if (builder.Port <= 0)
        {
            builder.Port = defaultPort;
        }

        builder.Scheme = builder.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase) ||
                         builder.Scheme.Equals("wss", StringComparison.OrdinalIgnoreCase)
            ? "wss"
            : "ws";

        builder.Path = "/ws/student";
        return builder.Uri;
    }
}
