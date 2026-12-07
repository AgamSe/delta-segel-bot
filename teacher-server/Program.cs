using System.Diagnostics;
using System.Net;
using System.Reflection;
using System.Text;
using SegelBot.Server.Models;
using SegelBot.Server.Services;

var config = ServerConfig.Load(args);

var builder = WebApplication.CreateBuilder(args);
builder.Logging.ClearProviders();
builder.Logging.AddFilter("Microsoft", LogLevel.Warning);
builder.Logging.AddConsole();

builder.WebHost.ConfigureKestrel(options =>
{
    options.Listen(IPAddress.Any, config.Port);
});

builder.Services.AddSingleton(config);
builder.Services.AddSingleton<AnnouncementStore>();
builder.Services.AddSingleton<ClassroomHub>();
builder.Services.AddHostedService<LanDiscoveryService>();

var app = builder.Build();
app.UseWebSockets(new WebSocketOptions
{
    KeepAliveInterval = TimeSpan.FromSeconds(20),
});

var hub = app.Services.GetRequiredService<ClassroomHub>();
var store = app.Services.GetRequiredService<AnnouncementStore>();

// Serve embedded Hebrew/RTL dashboard files directly from inside the single .exe
var embeddedFiles = new Dictionary<string, (string ResourceName, string ContentType)>(StringComparer.OrdinalIgnoreCase)
{
    ["/"] = ("SegelBot.Server.Public.index.html", "text/html; charset=utf-8"),
    ["/index.html"] = ("SegelBot.Server.Public.index.html", "text/html; charset=utf-8"),
    ["/styles.css"] = ("SegelBot.Server.Public.styles.css", "text/css; charset=utf-8"),
    ["/app.js"] = ("SegelBot.Server.Public.app.js", "application/javascript; charset=utf-8"),
};

var assembly = Assembly.GetExecutingAssembly();
foreach (var (route, info) in embeddedFiles)
{
    app.MapGet(route, () =>
    {
        using var stream = assembly.GetManifestResourceStream(info.ResourceName);
        if (stream is null) return Results.NotFound();
        using var reader = new StreamReader(stream, Encoding.UTF8);
        return Results.Content(reader.ReadToEnd(), info.ContentType, Encoding.UTF8);
    });
}

// WebSocket endpoints
app.Map("/ws/student", async (HttpContext ctx) =>
{
    if (!ctx.WebSockets.IsWebSocketRequest)
    {
        ctx.Response.StatusCode = StatusCodes.Status400BadRequest;
        return;
    }

    using var ws = await ctx.WebSockets.AcceptWebSocketAsync();
    await hub.HandleStudentWebSocketAsync(ctx, ws);
});

app.Map("/ws/teacher", async (HttpContext ctx) =>
{
    if (!ctx.WebSockets.IsWebSocketRequest)
    {
        ctx.Response.StatusCode = StatusCodes.Status400BadRequest;
        return;
    }

    if (!config.IsTeacherAuthorized(ctx))
    {
        ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return;
    }

    using var ws = await ctx.WebSockets.AcceptWebSocketAsync();
    await hub.HandleTeacherWebSocketAsync(ctx, ws);
});

// REST API (matches Node.js server 1:1)
app.MapGet("/api/health", () => Results.Json(new
{
    ok = true,
    onlineStudents = hub.GetOnlineStudents().Count,
    activeAnnouncementId = store.GetActiveAnnouncementId(),
}));

app.MapGet("/api/auth/status", (HttpContext ctx) =>
{
    var isLocal = ServerConfig.IsLocalhost(ctx.Connection.RemoteIpAddress);
    var authorized = config.IsTeacherAuthorized(ctx);
    return Results.Json(new
    {
        authorized,
        requiresPassword = !(config.AllowLocalhostNoAuth && isLocal),
        isLocal,
    });
});

app.MapPost("/api/auth/verify", (VerifyAuthRequest body) =>
{
    var candidate = (body.Password ?? body.Pin ?? string.Empty).Trim();
    return candidate.Length > 0 && ServerConfig.SecureEquals(candidate, config.TeacherPassword)
        ? Results.Json(new { authorized = true })
        : Results.Json(new { authorized = false, error = "Invalid teacher password" }, statusCode: 401);
});

app.MapGet("/api/state", (HttpContext ctx) =>
{
    if (!config.IsTeacherAuthorized(ctx))
    {
        return Results.Json(new { error = "Unauthorized: valid teacher password required" }, statusCode: 401);
    }

    var isLocal = ServerConfig.IsLocalhost(ctx.Connection.RemoteIpAddress);
    return Results.Json(new
    {
        students = hub.GetStudentsSnapshot(),
        announcements = store.GetAllSnapshot(),
        activeAnnouncementId = store.GetActiveAnnouncementId(),
        serverInfo = hub.GetServerInfo(isLocal),
    });
});

var validPriorities = new HashSet<string>(StringComparer.Ordinal) { "normal", "important", "urgent" };
var validDirections = new HashSet<string>(StringComparer.Ordinal) { "auto", "rtl", "ltr" };

app.MapPost("/api/announcements", async (HttpContext ctx, CreateAnnouncementRequest body) =>
{
    if (!config.IsTeacherAuthorized(ctx))
    {
        return Results.Json(new { error = "Unauthorized: valid teacher password required" }, statusCode: 401);
    }

    var message = (body.Message ?? string.Empty).Trim();
    if (string.IsNullOrEmpty(message))
    {
        return Results.Json(new { error = "Message text is required" }, statusCode: 400);
    }

    if (message.Length > 4000)
    {
        return Results.Json(new { error = "Message is too long (max 4000 characters)" }, statusCode: 400);
    }

    var title = (body.Title ?? string.Empty).Trim();
    if (title.Length > 160) title = title[..160];

    var priority = body.Priority is not null && validPriorities.Contains(body.Priority) ? body.Priority : "normal";
    var direction = body.Direction is not null && validDirections.Contains(body.Direction) ? body.Direction : "auto";
    var requireConfirm = body.RequireConfirm ?? true;
    var deliverToLateJoiners = body.DeliverToLateJoiners ?? true;

    var targetIds = body.TargetClientIds?
        .Where(x => !string.IsNullOrWhiteSpace(x))
        .Select(x => x.Trim())
        .Distinct(StringComparer.Ordinal)
        .ToList();
    var targetMode = string.Equals(body.TargetMode, "selected", StringComparison.OrdinalIgnoreCase) ||
                     (targetIds is { Count: > 0 })
        ? "selected"
        : "all";

    if (targetMode == "selected" && (targetIds is null || targetIds.Count == 0))
    {
        return Results.Json(
            new { error = "Select at least one student when sending to selected students" },
            statusCode: 400);
    }

    var created = await hub.BroadcastAnnouncementAsync(
        title,
        message,
        priority,
        direction,
        requireConfirm,
        deliverToLateJoiners,
        targetMode,
        targetMode == "selected" ? targetIds : null);

    return Results.Json(new { announcement = created }, statusCode: 201);
});

app.MapPost("/api/announcements/{id}/dismiss", async (HttpContext ctx, string id) =>
{
    if (!config.IsTeacherAuthorized(ctx))
    {
        return Results.Json(new { error = "Unauthorized: valid teacher password required" }, statusCode: 401);
    }

    var dismissed = await hub.DismissAnnouncementAsync(id);
    return dismissed is null
        ? Results.Json(new { error = "Announcement not found" }, statusCode: 404)
        : Results.Json(new { announcement = dismissed });
});

app.MapPost("/api/announcements/{id}/remind", async (HttpContext ctx, string id) =>
{
    if (!config.IsTeacherAuthorized(ctx))
    {
        return Results.Json(new { error = "Unauthorized: valid teacher password required" }, statusCode: 401);
    }

    var count = await hub.ResendPendingAnnouncementAsync(id);
    return count is null
        ? Results.Json(new { error = "Active announcement not found" }, statusCode: 404)
        : Results.Json(new { resentCount = count.Value });
});

app.MapDelete("/api/announcements/history", async (HttpContext ctx) =>
{
    if (!config.IsTeacherAuthorized(ctx))
    {
        return Results.Json(new { error = "Unauthorized: valid teacher password required" }, statusCode: 401);
    }

    await hub.ClearHistoryAsync();
    return Results.Json(new { ok = true });
});

app.Lifetime.ApplicationStarted.Register(() =>
{
    var ips = ServerConfig.GetLocalIPv4Addresses();
    Console.WriteLine();
    Console.WriteLine("====================================================");
    Console.WriteLine("  Segel-Bot Teacher Server (Standalone) is running!");
    Console.WriteLine("====================================================");
    Console.WriteLine($"  Local Dashboard : http://localhost:{config.Port}");
    foreach (var ip in ips)
    {
        Console.WriteLine($"  LAN Dashboard   : http://{ip}:{config.Port}");
    }
    Console.WriteLine($"  Teacher Password: {config.TeacherPassword}");
    if (config.EnableDiscovery)
    {
        Console.WriteLine($"  LAN Discovery   : UDP port {config.DiscoveryPort}");
    }
    Console.WriteLine("  Press Ctrl+C or close this window to stop.");
    Console.WriteLine("====================================================");
    Console.WriteLine();

    if (config.OpenBrowser)
    {
        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = $"http://localhost:{config.Port}",
                UseShellExecute = true,
            });
        }
        catch
        {
            // Ignore if browser launch fails
        }
    }
});

await app.RunAsync();
