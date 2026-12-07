using System.Text.RegularExpressions;
using System.Windows;

namespace SegelBot.Student.Utils;

public static partial class TextDirectionHelper
{
    [GeneratedRegex(@"[\u0590-\u05FF\u0600-\u06FF]", RegexOptions.Compiled)]
    private static partial Regex RtlScriptRegex();

    public static bool IsRtl(string? directionHint, string? title, string? message)
    {
        if (string.Equals(directionHint, "rtl", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        if (string.Equals(directionHint, "ltr", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return RtlScriptRegex().IsMatch($"{title} {message}");
    }

    public static System.Windows.FlowDirection ResolveFlowDirection(string? directionHint, string? title, string? message)
    {
        return IsRtl(directionHint, title, message)
            ? System.Windows.FlowDirection.RightToLeft
            : System.Windows.FlowDirection.LeftToRight;
    }
}
