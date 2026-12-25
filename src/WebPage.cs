using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Manubrium.Requests;

/// <summary>
/// Adds the request button to Jellyfin's own web page while it is being sent. No file on disk is changed, so
/// removing the plugin removes it. Only the start page is touched; if anything is unexpected it goes out as it was.
/// The script holds nothing private: it is the same for everybody, and all it can do is call the plugin's
/// routes as the person who is signed in.
/// </summary>
public class WebPage(ILogger<WebPage> log) : IStartupFilter
{
    private static readonly Lazy<string> Script = new(() =>
    {
        using var s = typeof(WebPage).Assembly.GetManifestResourceStream("Manubrium.Requests.web.js")!;
        using var r = new StreamReader(s);
        return "<script id=\"manubrium-requests\">" + r.ReadToEnd() + "</script>";
    });

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(Handle);
        next(app);
    };

    internal static bool IsStartPage(HttpRequest r) =>
        HttpMethods.IsGet(r.Method)
        && (r.Path.Value?.EndsWith("/web/", StringComparison.OrdinalIgnoreCase) == true
            || r.Path.Value?.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase) == true);

    internal static string? AddTo(string html)
    {
        var at = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
        return at < 0 || html.Contains("id=\"manubrium-requests\"", StringComparison.Ordinal) ? null : html.Insert(at, Script.Value);
    }

    private async Task Handle(HttpContext context, RequestDelegate next)
    {
        if (!IsStartPage(context.Request) || Plugin.Instance?.Configuration is not { WebButton: true, SeerrUrl.Length: > 0 })
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        // A whole, uncompressed page is needed to add to it.
        var headers = context.Request.Headers;
        headers.Remove("Accept-Encoding");
        headers.Remove("If-None-Match");
        headers.Remove("If-Modified-Since");
        headers.Remove("Range");

        var real = context.Response.Body;
        using var page = new MemoryStream();
        context.Response.Body = page;
        try
        {
            await next(context).ConfigureAwait(false);
        }
        finally
        {
            context.Response.Body = real;
        }

        var bytes = page.ToArray();
        if (context.Response.StatusCode == 200
            && context.Response.ContentType?.StartsWith("text/html", StringComparison.OrdinalIgnoreCase) == true
            && string.IsNullOrEmpty(context.Response.Headers.ContentEncoding))
        {
            try
            {
                if (AddTo(Encoding.UTF8.GetString(bytes)) is { } changed)
                {
                    bytes = Encoding.UTF8.GetBytes(changed);
                    context.Response.ContentLength = bytes.Length;
                    context.Response.Headers.Remove("ETag");
                    context.Response.Headers.Remove("Last-Modified");
                    context.Response.Headers.CacheControl = "no-cache";
                }
            }
            catch (Exception e)
            {
                log.LogWarning(e, "The request button could not be added to the web page");
            }
        }

        if (bytes.Length > 0)
        {
            await real.WriteAsync(bytes, context.RequestAborted).ConfigureAwait(false);
        }
    }
}
