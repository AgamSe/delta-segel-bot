using Microsoft.Win32;

namespace SegelBot.Student.Services;

public static class StartupManager
{
    private const string RunRegistryPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string AppValueName = "SegelBotStudent";

    public static string GetExecutablePath()
    {
        return Environment.ProcessPath
               ?? System.Diagnostics.Process.GetCurrentProcess().MainModule?.FileName
               ?? string.Empty;
    }

    public static void InstallStartup(bool allUsers, string? serverUrlOverride = null)
    {
        var exePath = GetExecutablePath();
        if (string.IsNullOrWhiteSpace(exePath))
        {
            throw new InvalidOperationException("Unable to determine executable path.");
        }

        var command = string.IsNullOrWhiteSpace(serverUrlOverride)
            ? $"\"{exePath}\""
            : $"\"{exePath}\" --server \"{serverUrlOverride}\"";

        var root = allUsers ? Registry.LocalMachine : Registry.CurrentUser;
        using var key = root.OpenSubKey(RunRegistryPath, writable: true)
                        ?? root.CreateSubKey(RunRegistryPath, writable: true);
        key.SetValue(AppValueName, command, RegistryValueKind.String);
    }

    public static void UninstallStartup(bool includeAllUsers)
    {
        TryDeleteValue(Registry.CurrentUser);
        if (includeAllUsers)
        {
            TryDeleteValue(Registry.LocalMachine);
        }
    }

    private static void TryDeleteValue(RegistryKey root)
    {
        try
        {
            using var key = root.OpenSubKey(RunRegistryPath, writable: true);
            key?.DeleteValue(AppValueName, throwOnMissingValue: false);
        }
        catch
        {
            // Ignore if lacking permission for HKLM
        }
    }
}
