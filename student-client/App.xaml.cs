using System.Drawing;
using System.Windows;
using SegelBot.Student.Config;
using SegelBot.Student.Models;
using SegelBot.Student.Services;
using SegelBot.Student.Views;
using WinForms = System.Windows.Forms;

namespace SegelBot.Student;

public partial class App : System.Windows.Application
{
    private const string SingleInstanceMutexName = @"Local\SegelBotStudentAppMutex";

    private Mutex? _instanceMutex;
    private WinForms.NotifyIcon? _trayIcon;
    private WinForms.ToolStripMenuItem? _statusMenuItem;
    private ServerConnectionService? _connection;
    private ClientConfig _config = new();
    private AnnouncementWindow? _activeWindow;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        // Handle startup management CLI flags and exit immediately
        if (HandleCliUtilityFlags(e.Args))
        {
            Shutdown(0);
            return;
        }

        _config = ClientConfig.Load(e.Args);

        // Optional preview/test mode: show a sample Hebrew announcement and exit on confirm
        if (e.Args.Any(a => a.Equals("--test-popup", StringComparison.OrdinalIgnoreCase)))
        {
            var sample = new AnnouncementDto
            {
                Id = "test-preview",
                Title = "בדיקת מערכת Segel-Bot",
                Message = "שלום תלמידים! זוהי הודעת בדיקה בעברית.\nאם אתם רואים חלון זה, המערכת מותקנת ופועלת כראוי.",
                Priority = "normal",
                Direction = "auto",
                RequireConfirm = true,
                CreatedAt = DateTimeOffset.Now.ToString("O"),
            };

            var testWindow = new AnnouncementWindow(sample, _config.PlaySound, _ => Task.CompletedTask);
            testWindow.Closed += (_, _) => Shutdown(0);
            testWindow.Show();
            return;
        }

        // Prevent duplicate background agents in the same Windows user session
        _instanceMutex = new Mutex(true, SingleInstanceMutexName, out var createdNew);
        if (!createdNew)
        {
            Shutdown(0);
            return;
        }

        SetupTrayIcon();

        _connection = new ServerConnectionService(_config);
        _connection.StatusChanged += OnConnectionStatusChanged;
        _connection.AnnouncementReceived += OnAnnouncementReceived;
        _connection.AnnouncementDismissed += OnAnnouncementDismissed;
        _connection.Start();
    }

    private static bool HandleCliUtilityFlags(string[] args)
    {
        if (args.Any(a => a.Equals("--install-startup", StringComparison.OrdinalIgnoreCase)))
        {
            var serverOverride = GetArgValue(args, "--server");
            StartupManager.InstallStartup(allUsers: false, serverUrlOverride: serverOverride);
            return true;
        }

        if (args.Any(a => a.Equals("--install-startup-all", StringComparison.OrdinalIgnoreCase)))
        {
            var serverOverride = GetArgValue(args, "--server");
            StartupManager.InstallStartup(allUsers: true, serverUrlOverride: serverOverride);
            return true;
        }

        if (args.Any(a => a.Equals("--uninstall-startup", StringComparison.OrdinalIgnoreCase)))
        {
            StartupManager.UninstallStartup(includeAllUsers: true);
            return true;
        }

        return false;
    }

    private static string? GetArgValue(string[] args, string key)
    {
        for (int i = 0; i < args.Length - 1; i++)
        {
            if (args[i].Equals(key, StringComparison.OrdinalIgnoreCase))
            {
                return args[i + 1].Trim();
            }
        }
        return null;
    }

    private void SetupTrayIcon()
    {
        _statusMenuItem = new WinForms.ToolStripMenuItem("Status: Starting...") { Enabled = false };
        var reconnectItem = new WinForms.ToolStripMenuItem("Reconnect to Teacher");
        reconnectItem.Click += async (_, _) =>
        {
            if (_connection is not null)
            {
                await _connection.ForceReconnectAsync();
            }
        };

        var menu = new WinForms.ContextMenuStrip();
        menu.Items.Add(new WinForms.ToolStripMenuItem("Segel-Bot Student Agent") { Enabled = false });
        menu.Items.Add(_statusMenuItem);
        menu.Items.Add(new WinForms.ToolStripSeparator());
        menu.Items.Add(reconnectItem);

        _trayIcon = new WinForms.NotifyIcon
        {
            Icon = SystemIcons.Information,
            Visible = true,
            Text = "Segel-Bot — Starting...",
            ContextMenuStrip = menu,
        };
    }

    private void OnConnectionStatusChanged(string status)
    {
        Dispatcher.BeginInvoke(() =>
        {
            var shortText = $"Segel-Bot: {status}";
            if (shortText.Length > 63)
            {
                shortText = shortText[..63];
            }

            if (_trayIcon is not null)
            {
                _trayIcon.Text = shortText;
            }

            if (_statusMenuItem is not null)
            {
                _statusMenuItem.Text = status;
            }
        });
    }

    private void OnAnnouncementReceived(AnnouncementDto announcement)
    {
        Dispatcher.BeginInvoke(() =>
        {
            // If the same announcement is already open (e.g., teacher clicked Remind), bring it back to front
            if (_activeWindow is not null && _activeWindow.AnnouncementId == announcement.Id)
            {
                _activeWindow.BringToFront();
                _ = _connection?.SendDeliveredAsync(announcement.Id);
                return;
            }

            // Close any older popup before showing the new one
            if (_activeWindow is not null)
            {
                _activeWindow.DismissFromServer();
                _activeWindow = null;
            }

            var window = new AnnouncementWindow(
                announcement,
                _config.PlaySound,
                async id =>
                {
                    if (_connection is not null)
                    {
                        await _connection.SendConfirmAsync(id);
                    }
                });

            window.Closed += (_, _) =>
            {
                if (ReferenceEquals(_activeWindow, window))
                {
                    _activeWindow = null;
                }
            };

            _activeWindow = window;
            window.Show();
            _ = _connection?.SendDeliveredAsync(announcement.Id);
        });
    }

    private void OnAnnouncementDismissed(string announcementId)
    {
        Dispatcher.BeginInvoke(() =>
        {
            if (_activeWindow is not null && _activeWindow.AnnouncementId == announcementId)
            {
                _activeWindow.DismissFromServer();
                _activeWindow = null;
            }
        });
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _connection?.Dispose();
        if (_trayIcon is not null)
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
        }
        _instanceMutex?.ReleaseMutex();
        _instanceMutex?.Dispose();
        base.OnExit(e);
    }
}
