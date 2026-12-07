using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;

namespace SegelBot.Server.Services;

public sealed class ServerConfig
{
    public int Port { get; init; } = 3847;
    public int DiscoveryPort { get; init; } = 3848;
    public bool EnableDiscovery { get; init; } = true;
    public bool OpenBrowser { get; init; } = true;
    public bool AllowLocalhostNoAuth { get; init; } = true;
    public string DataDir { get; init; } = string.Empty;
    public string TeacherPin { get; init; } = string.Empty;

    public static ServerConfig Load(string[] args)
    {
        var port = ParseInt(GetArg(args, "--port") ?? Environment.GetEnvironmentVariable("PORT"), 3847);
        var discoveryPort = ParseInt(GetArg(args, "--discovery-port") ?? Environment.GetEnvironmentVariable("DISCOVERY_PORT"), 3848);
        var enableDiscovery = !HasFlag(args, "--no-discovery") &&
                              !string.Equals(Environment.GetEnvironmentVariable("ENABLE_DISCOVERY"), "false", StringComparison.OrdinalIgnoreCase);
        var openBrowser = OperatingSystem.IsWindows() && !HasFlag(args, "--no-browser") &&
                          !string.Equals(Environment.GetEnvironmentVariable("OPEN_BROWSER"), "false", StringComparison.OrdinalIgnoreCase);
        var allowLocalhostNoAuth = !HasFlag(args, "--require-local-pin") &&
                                   !string.Equals(Environment.GetEnvironmentVariable("ALLOW_LOCALHOST_NO_AUTH"), "false", StringComparison.OrdinalIgnoreCase);

        var dataDir = GetArg(args, "--data-dir")
                      ?? Environment.GetEnvironmentVariable("DATA_DIR")
                      ?? Path.Combine(AppContext.BaseDirectory, "data");

        var pinOverride = GetArg(args, "--pin") ?? Environment.GetEnvironmentVariable("TEACHER_PIN");
        var pin = LoadOrCreatePin(dataDir, pinOverride);

        return new ServerConfig
        {
            Port = port,
            DiscoveryPort = discoveryPort,
            EnableDiscovery = enableDiscovery,
            OpenBrowser = openBrowser,
            AllowLocalhostNoAuth = allowLocalhostNoAuth,
            DataDir = dataDir,
            TeacherPin = pin,
        };
    }

    private static string LoadOrCreatePin(string dataDir, string? overridePin)
    {
        if (!string.IsNullOrWhiteSpace(overridePin))
        {
            return overridePin.Trim();
        }

        Directory.CreateDirectory(dataDir);
        var pinFile = Path.Combine(dataDir, "teacher-pin.txt");
        if (File.Exists(pinFile))
        {
            var existing = File.ReadAllText(pinFile).Trim();
            if (!string.IsNullOrWhiteSpace(existing))
            {
                return existing;
            }
        }

        var generated = RandomNumberGenerator.GetInt32(100000, 999999).ToString();
        File.WriteAllText(pinFile, $"{generated}{Environment.NewLine}");
        return generated;
    }

    public static List<string> GetLocalIPv4Addresses()
    {
        var results = new List<string>();
        try
        {
            foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (ni.OperationalStatus != OperationalStatus.Up) continue;
                if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;

                foreach (var unicast in ni.GetIPProperties().UnicastAddresses)
                {
                    if (unicast.Address.AddressFamily == AddressFamily.InterNetwork &&
                        !IPAddress.IsLoopback(unicast.Address))
                    {
                        var ip = unicast.Address.ToString();
                        if (!ip.StartsWith("169.254.", StringComparison.Ordinal))
                        {
                            results.Add(ip);
                        }
                    }
                }
            }
        }
        catch
        {
            // Ignore network enumeration issues
        }

        if (results.Count == 0)
        {
            results.Add("127.0.0.1");
        }

        return results;
    }

    public static bool IsLocalhost(IPAddress? address)
    {
        if (address is null) return false;
        if (IPAddress.IsLoopback(address)) return true;
        if (address.IsIPv4MappedToIPv6 && IPAddress.IsLoopback(address.MapToIPv4())) return true;
        return false;
    }

    public bool IsTeacherAuthorized(HttpContext ctx)
    {
        if (AllowLocalhostNoAuth && IsLocalhost(ctx.Connection.RemoteIpAddress))
        {
            return true;
        }

        var headerPin = ctx.Request.Headers["x-teacher-pin"].FirstOrDefault();
        var queryPin = ctx.Request.Query["pin"].FirstOrDefault();
        var supplied = (headerPin ?? queryPin ?? string.Empty).Trim();
        return supplied.Length > 0 && string.Equals(supplied, TeacherPin, StringComparison.Ordinal);
    }

    private static string? GetArg(string[] args, string flag)
    {
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals(flag, StringComparison.OrdinalIgnoreCase))
            {
                return args[i + 1];
            }
        }
        return null;
    }

    private static bool HasFlag(string[] args, string flag) =>
        args.Any(a => a.Equals(flag, StringComparison.OrdinalIgnoreCase));

    private static int ParseInt(string? raw, int fallback) =>
        int.TryParse(raw, out var value) && value > 0 ? value : fallback;
}
