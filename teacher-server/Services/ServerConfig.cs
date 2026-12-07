using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace SegelBot.Server.Services;

public sealed class ServerConfig
{
    public int Port { get; init; } = 3847;
    public int DiscoveryPort { get; init; } = 3848;
    public bool EnableDiscovery { get; init; } = true;
    public bool OpenBrowser { get; init; } = true;
    public bool AllowLocalhostNoAuth { get; init; } = true;
    public string DataDir { get; init; } = string.Empty;
    public string TeacherPassword { get; init; } = string.Empty;

    public static ServerConfig Load(string[] args)
    {
        var port = ParseInt(GetArg(args, "--port") ?? Environment.GetEnvironmentVariable("PORT"), 3847);
        var discoveryPort = ParseInt(GetArg(args, "--discovery-port") ?? Environment.GetEnvironmentVariable("DISCOVERY_PORT"), 3848);
        var enableDiscovery = !HasFlag(args, "--no-discovery") &&
                              !string.Equals(Environment.GetEnvironmentVariable("ENABLE_DISCOVERY"), "false", StringComparison.OrdinalIgnoreCase);
        var openBrowser = OperatingSystem.IsWindows() && !HasFlag(args, "--no-browser") &&
                          !string.Equals(Environment.GetEnvironmentVariable("OPEN_BROWSER"), "false", StringComparison.OrdinalIgnoreCase);
        var allowLocalhostNoAuth = !HasFlag(args, "--require-local-password") &&
                                   !HasFlag(args, "--require-local-pin") &&
                                   !string.Equals(Environment.GetEnvironmentVariable("ALLOW_LOCALHOST_NO_AUTH"), "false", StringComparison.OrdinalIgnoreCase);

        var dataDir = GetArg(args, "--data-dir")
                      ?? Environment.GetEnvironmentVariable("DATA_DIR")
                      ?? Path.Combine(AppContext.BaseDirectory, "data");

        var passOverride = GetArg(args, "--password")
                           ?? GetArg(args, "--pin")
                           ?? Environment.GetEnvironmentVariable("TEACHER_PASSWORD")
                           ?? Environment.GetEnvironmentVariable("TEACHER_PIN");
        var password = LoadOrCreatePassword(dataDir, passOverride);

        return new ServerConfig
        {
            Port = port,
            DiscoveryPort = discoveryPort,
            EnableDiscovery = enableDiscovery,
            OpenBrowser = openBrowser,
            AllowLocalhostNoAuth = allowLocalhostNoAuth,
            DataDir = dataDir,
            TeacherPassword = password,
        };
    }

    private static string GenerateStrongPassword(int length = 12)
    {
        const string upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
        const string lower = "abcdefghijkmnopqrstuvwxyz";
        const string digits = "23456789";
        const string symbols = "!@#$%^&*-_=+?";
        const string all = upper + lower + digits + symbols;

        var chars = new List<char>(length)
        {
            upper[RandomNumberGenerator.GetInt32(upper.Length)],
            lower[RandomNumberGenerator.GetInt32(lower.Length)],
            digits[RandomNumberGenerator.GetInt32(digits.Length)],
            symbols[RandomNumberGenerator.GetInt32(symbols.Length)],
        };

        while (chars.Count < length)
        {
            chars.Add(all[RandomNumberGenerator.GetInt32(all.Length)]);
        }

        for (int i = chars.Count - 1; i > 0; i--)
        {
            int j = RandomNumberGenerator.GetInt32(i + 1);
            (chars[i], chars[j]) = (chars[j], chars[i]);
        }

        return new string(chars.ToArray());
    }

    private static string LoadOrCreatePassword(string dataDir, string? overridePassword)
    {
        if (!string.IsNullOrWhiteSpace(overridePassword))
        {
            return overridePassword.Trim();
        }

        var passwordFileEnv = Environment.GetEnvironmentVariable("TEACHER_PASSWORD_FILE");
        if (!string.IsNullOrWhiteSpace(passwordFileEnv) && File.Exists(passwordFileEnv))
        {
            var fromFile = File.ReadAllText(passwordFileEnv, Encoding.UTF8).Trim();
            if (!string.IsNullOrWhiteSpace(fromFile))
            {
                return fromFile;
            }
        }

        Directory.CreateDirectory(dataDir);
        var passFile = Path.Combine(dataDir, "teacher-password.txt");
        if (File.Exists(passFile))
        {
            var existing = File.ReadAllText(passFile, Encoding.UTF8).Trim();
            if (!string.IsNullOrWhiteSpace(existing))
            {
                return existing;
            }
        }

        var generated = GenerateStrongPassword(12);
        File.WriteAllText(passFile, $"{generated}{Environment.NewLine}", new UTF8Encoding(false));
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

    public static bool SecureEquals(string a, string b)
    {
        var bytesA = Encoding.UTF8.GetBytes(a);
        var bytesB = Encoding.UTF8.GetBytes(b);
        return bytesA.Length == bytesB.Length && CryptographicOperations.FixedTimeEquals(bytesA, bytesB);
    }

    public bool IsTeacherAuthorized(HttpContext ctx)
    {
        if (AllowLocalhostNoAuth && IsLocalhost(ctx.Connection.RemoteIpAddress))
        {
            return true;
        }

        string? supplied = null;
        var b64Header = ctx.Request.Headers["x-teacher-password-b64"].FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(b64Header))
        {
            try
            {
                supplied = Encoding.UTF8.GetString(Convert.FromBase64String(b64Header));
            }
            catch
            {
                supplied = null;
            }
        }

        supplied ??= ctx.Request.Headers["x-teacher-password"].FirstOrDefault()
                     ?? ctx.Request.Headers["x-teacher-pin"].FirstOrDefault()
                     ?? ctx.Request.Query["password"].FirstOrDefault()
                     ?? ctx.Request.Query["pin"].FirstOrDefault();

        var trimmed = (supplied ?? string.Empty).Trim();
        return trimmed.Length > 0 && SecureEquals(trimmed, TeacherPassword);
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
