using System.ComponentModel;
using System.Globalization;
using System.Media;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using SegelBot.Student.Models;
using SegelBot.Student.Utils;

namespace SegelBot.Student.Views;

public partial class AnnouncementWindow : Window
{
    private readonly AnnouncementDto _announcement;
    private readonly Func<string, Task> _onConfirm;
    private bool _allowClose;

    public string AnnouncementId => _announcement.Id;

    public AnnouncementWindow(AnnouncementDto announcement, bool playSound, Func<string, Task> onConfirm)
    {
        InitializeComponent();
        _announcement = announcement;
        _onConfirm = onConfirm;

        ApplyAnnouncement(announcement);

        Loaded += (_, _) =>
        {
            BringToFront();
            if (playSound)
            {
                try
                {
                    SystemSounds.Exclamation.Play();
                }
                catch
                {
                    // Ignore audio failures on muted/headless machines
                }
            }
        };
    }

    private void ApplyAnnouncement(AnnouncementDto announcement)
    {
        var isRtl = TextDirectionHelper.IsRtl(announcement.Direction, announcement.Title, announcement.Message);
        FlowDirection = isRtl ? System.Windows.FlowDirection.RightToLeft : System.Windows.FlowDirection.LeftToRight;

        var accent = announcement.Priority switch
        {
            "urgent" => new SolidColorBrush(System.Windows.Media.Color.FromRgb(220, 38, 38)),
            "important" => new SolidColorBrush(System.Windows.Media.Color.FromRgb(217, 119, 6)),
            _ => new SolidColorBrush(System.Windows.Media.Color.FromRgb(37, 99, 235)),
        };

        HeaderBorder.Background = accent;
        ConfirmButton.Background = accent;

        BadgeText.Text = (isRtl, announcement.Priority) switch
        {
            (true, "urgent") => "הודעה דחופה מהמורה",
            (true, "important") => "הודעה חשובה מהמורה",
            (true, _) => "הודעה מהמורה",
            (false, "urgent") => "Urgent Announcement",
            (false, "important") => "Important Announcement",
            _ => "Teacher Announcement",
        };

        ConfirmButton.Content = isRtl ? "אישור — קראתי ✓" : "Confirm — Got it ✓";
        FooterHintText.Text = isRtl
            ? "לחץ על אישור כדי לסגור את ההודעה"
            : "Click Confirm to close this announcement";

        if (!string.IsNullOrWhiteSpace(announcement.Title))
        {
            TitleText.Text = announcement.Title;
            TitleText.Visibility = Visibility.Visible;
        }
        else
        {
            TitleText.Visibility = Visibility.Collapsed;
        }

        MessageBoxText.Text = announcement.Message;
        CloseButton.Visibility = announcement.RequireConfirm ? Visibility.Collapsed : Visibility.Visible;

        if (DateTimeOffset.TryParse(announcement.CreatedAt, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var dto))
        {
            TimeText.Text = dto.ToLocalTime().ToString("HH:mm");
        }
        else
        {
            TimeText.Text = DateTime.Now.ToString("HH:mm");
        }
    }

    public void BringToFront()
    {
        if (WindowState == WindowState.Minimized)
        {
            WindowState = WindowState.Normal;
        }

        Topmost = false;
        Topmost = true;
        Activate();
        Focus();
        ConfirmButton.Focus();
    }

    public void DismissFromServer()
    {
        _allowClose = true;
        Close();
    }

    private void HeaderBorder_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ButtonState == MouseButtonState.Pressed)
        {
            DragMove();
        }
    }

    private async void ConfirmButton_Click(object sender, RoutedEventArgs e)
    {
        ConfirmButton.IsEnabled = false;
        try
        {
            await _onConfirm(_announcement.Id);
        }
        catch
        {
            // Still close the window so student is never stuck if server drops momentarily
        }

        _allowClose = true;
        Close();
    }

    private void CloseButton_Click(object sender, RoutedEventArgs e)
    {
        if (!_announcement.RequireConfirm)
        {
            _allowClose = true;
            Close();
        }
    }

    protected override void OnClosing(CancelEventArgs e)
    {
        if (_announcement.RequireConfirm && !_allowClose)
        {
            e.Cancel = true;
            return;
        }

        base.OnClosing(e);
    }
}
