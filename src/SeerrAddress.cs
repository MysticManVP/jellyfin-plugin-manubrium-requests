using System.Net;
using System.Net.Sockets;

namespace Manubrium.Requests;

/// <summary>Where the plugin may connect: the address an administrator typed, and only inside the home network.</summary>
internal static class SeerrAddress
{
    private static readonly IPNetwork[] Allowed =
    [
        IPNetwork.Parse("127.0.0.0/8"),
        IPNetwork.Parse("10.0.0.0/8"),
        IPNetwork.Parse("172.16.0.0/12"),
        IPNetwork.Parse("192.168.0.0/16"),
        IPNetwork.Parse("100.64.0.0/10"), // private overlay networks such as Tailscale
        IPNetwork.Parse("::1/128"),
        IPNetwork.Parse("fc00::/7"),
    ];

    public static bool IsPrivate(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6)
        {
            ip = ip.MapToIPv4();
        }

        return Allowed.Any(n => n.Contains(ip));
    }

    /// <summary>Returns scheme, host and port only, or throws. Empty turns the plugin off.</summary>
    public static string Normalize(string? input)
    {
        input = (input ?? string.Empty).Trim();
        if (input.Length == 0)
        {
            return string.Empty;
        }

        if (!Uri.TryCreate(input, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            || uri.Host.Length == 0
            || uri.UserInfo.Length > 0
            || uri.AbsolutePath != "/"
            || uri.Query.Length > 0
            || uri.Fragment.Length > 0)
        {
            throw new ArgumentException("The Seerr address must look like http://192.168.1.10:5055");
        }

        return uri.GetLeftPart(UriPartial.Authority);
    }

    /// <summary>
    /// Opens the connection itself, to an address that was just checked. Checking the name beforehand
    /// would not be enough: it could point somewhere else by the time of the connection.
    /// </summary>
    public static async ValueTask<Stream> ConnectAsync(SocketsHttpConnectionContext context, CancellationToken ct)
    {
        var found = await Dns.GetHostAddressesAsync(context.DnsEndPoint.Host, ct).ConfigureAwait(false);
        var allowed = found.Where(IsPrivate).ToArray();
        if (allowed.Length == 0)
        {
            throw new HttpRequestException("The Seerr address is not inside the home network.");
        }

        var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            await socket.ConnectAsync(allowed, context.DnsEndPoint.Port, ct).ConfigureAwait(false);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch
        {
            socket.Dispose();
            throw;
        }
    }
}
