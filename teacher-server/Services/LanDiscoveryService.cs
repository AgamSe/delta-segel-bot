using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;

namespace SegelBot.Server.Services;

public sealed class LanDiscoveryService : BackgroundService
{
    private const string DiscoveryRequest = "SEGEL_BOT_DISCOVER";
    private readonly ServerConfig _config;

    public LanDiscoveryService(ServerConfig config)
    {
        _config = config;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_config.EnableDiscovery) return;

        UdpClient? udp = null;
        try
        {
            udp = new UdpClient();
            udp.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);
            udp.Client.Bind(new IPEndPoint(IPAddress.Any, _config.DiscoveryPort));
            udp.EnableBroadcast = true;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[discovery] Warning: could not bind UDP port {_config.DiscoveryPort} ({ex.Message}). Continuing without LAN auto-discovery.");
            udp?.Dispose();
            return;
        }

        using (udp)
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    var result = await udp.ReceiveAsync(stoppingToken);
                    var text = Encoding.UTF8.GetString(result.Buffer).Trim();
                    if (!string.Equals(text, DiscoveryRequest, StringComparison.Ordinal))
                    {
                        continue;
                    }

                    var reply = JsonSerializer.Serialize(new
                    {
                        service = "segel-bot",
                        port = _config.Port,
                        hostname = Environment.MachineName,
                    });
                    var bytes = Encoding.UTF8.GetBytes(reply);
                    await udp.SendAsync(bytes, bytes.Length, result.RemoteEndPoint);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
                catch
                {
                    // Ignore malformed or transient UDP errors
                }
            }
        }
    }
}
