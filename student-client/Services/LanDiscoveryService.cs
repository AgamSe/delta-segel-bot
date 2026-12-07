using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using SegelBot.Student.Models;

namespace SegelBot.Student.Services;

public sealed class LanDiscoveryService
{
    private const string DiscoveryRequest = "SEGEL_BOT_DISCOVER";

    public async Task<Uri?> DiscoverServerAsync(int discoveryPort, CancellationToken cancellationToken)
    {
        using var udp = new UdpClient();
        udp.EnableBroadcast = true;

        var payload = Encoding.UTF8.GetBytes(DiscoveryRequest);

        // Send broadcast to classroom LAN and loopback (for single-machine testing)
        var targets = new[]
        {
            new IPEndPoint(IPAddress.Broadcast, discoveryPort),
            new IPEndPoint(IPAddress.Loopback, discoveryPort),
        };

        foreach (var target in targets)
        {
            try
            {
                await udp.SendAsync(payload, payload.Length, target);
            }
            catch
            {
                // Ignore unreachable interface errors
            }
        }

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(2.5));

        try
        {
            while (!timeoutCts.IsCancellationRequested)
            {
                var result = await udp.ReceiveAsync(timeoutCts.Token);
                var text = Encoding.UTF8.GetString(result.Buffer);
                var reply = JsonSerializer.Deserialize<DiscoveryReply>(text);
                if (reply is not null &&
                    string.Equals(reply.Service, "segel-bot", StringComparison.OrdinalIgnoreCase) &&
                    reply.Port > 0)
                {
                    var host = result.RemoteEndPoint.Address.ToString();
                    return new Uri($"ws://{host}:{reply.Port}/ws/student");
                }
            }
        }
        catch (OperationCanceledException)
        {
            // Timed out without reply
        }
        catch
        {
            // Ignore transient network errors
        }

        return null;
    }
}
