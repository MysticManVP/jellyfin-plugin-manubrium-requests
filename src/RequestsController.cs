using System.ComponentModel.DataAnnotations;
using MediaBrowser.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Manubrium.Requests;

public record AskBody([Required] string Type, [Range(1, int.MaxValue)] int Id, int[]? Seasons);

/// <summary>
/// The only things reachable from outside. Every route needs a signed-in Jellyfin user, and what they may do
/// is decided by the Seerr account linked to that user. Who is asking always comes from the sign-in, never
/// from anything the app sends.
/// </summary>
[ApiController]
[Authorize]
[Route("Manubrium/Requests")]
public class RequestsController(SeerrClient seerr, RateLimit limit, ILogger<RequestsController> log) : ControllerBase
{
    private const int PerMinute = 60; // searching sends one every time typing pauses
    private const int LooksPerMinute = 120; // opening a title sends two
    private const int AsksPerMinute = 10;

    /// <summary>Tells the app whether to show its button.</summary>
    [HttpGet("Status")]
    public Task<ActionResult> Status(CancellationToken ct) =>
        Answer("status", PerMinute, async me =>
        {
            var config = Plugin.Instance!.Configuration;
            var user = config.SeerrUrl.Length > 0 && config.HasApiKey ? await seerr.FindUser(me, ct).ConfigureAwait(false) : null;
            return new { Movies = user?.Movies ?? false, Shows = user?.Shows ?? false };
        });

    [HttpGet("Trending")]
    public Task<ActionResult> Trending([FromQuery, Range(1, 500)] int page = 1, CancellationToken ct = default) =>
        Answer("browse", PerMinute, async me => await seerr.Trending(await Requester(me, ct).ConfigureAwait(false), page, ct).ConfigureAwait(false));

    [HttpGet("Search")]
    public Task<ActionResult> Search([FromQuery, Required, StringLength(100, MinimumLength = 2)] string query, [FromQuery, Range(1, 500)] int page = 1, CancellationToken ct = default) =>
        Answer("browse", PerMinute, async me => await seerr.Search(await Requester(me, ct).ConfigureAwait(false), query, page, ct).ConfigureAwait(false));

    [HttpGet("Shows/{id:int:min(1)}/Seasons")]
    public Task<ActionResult> Seasons(int id, CancellationToken ct) =>
        Answer("browse", PerMinute, async me =>
        {
            var user = await Requester(me, ct).ConfigureAwait(false);
            return user.Shows ? await seerr.Seasons(user, id, ct).ConfigureAwait(false) : throw NotAllowed();
        });

    [HttpGet("Movies/{id:int:min(1)}")]
    public Task<ActionResult> Movie(int id, CancellationToken ct) => Look("movie", (user, type) => seerr.About(user, type, id, ct), ct);

    [HttpGet("Shows/{id:int:min(1)}")]
    public Task<ActionResult> Show(int id, CancellationToken ct) => Look("tv", (user, type) => seerr.About(user, type, id, ct), ct);

    [HttpGet("Movies/{id:int:min(1)}/Ratings")]
    public Task<ActionResult> MovieRatings(int id, CancellationToken ct) => Look("movie", (user, type) => seerr.Ratings(user, type, id, ct), ct);

    [HttpGet("Shows/{id:int:min(1)}/Ratings")]
    public Task<ActionResult> ShowRatings(int id, CancellationToken ct) => Look("tv", (user, type) => seerr.Ratings(user, type, id, ct), ct);

    [HttpPost]
    [RequestSizeLimit(4096)]
    [Consumes("application/json")]
    public Task<ActionResult> Ask([FromBody] AskBody body, CancellationToken ct) =>
        Answer("ask", AsksPerMinute, async me =>
        {
            var seasons = body.Seasons?.Distinct().ToArray() ?? [];
            if (body.Type is not ("movie" or "tv")
                || (body.Type == "tv" && (seasons.Length is 0 or > 200 || seasons.Any(s => s is < 1 or > 10_000))))
            {
                throw new SeerrException(400, "That isn't a valid request.");
            }

            var user = await Requester(me, ct).ConfigureAwait(false);
            if (!(body.Type == "movie" ? user.Movies : user.Shows))
            {
                throw NotAllowed();
            }

            var approved = await seerr.Request(user, body.Type, body.Id, seasons, ct).ConfigureAwait(false);
            log.LogInformation("Jellyfin user {User} requested {Type} {Id}", me, body.Type, body.Id);
            return new { Approved = approved };
        });

    /// <summary>Lets the settings page check the saved address and key. Administrators only.</summary>
    [HttpPost("Test")]
    [Authorize(Policy = Policies.RequiresElevation)]
    public Task<ActionResult> Test(CancellationToken ct) =>
        Answer("test", AsksPerMinute, async me => new { Linked = await seerr.FindUser(me, ct).ConfigureAwait(false) is not null });

    private Task<ActionResult> Look<T>(string type, Func<SeerrUser, string, Task<T>> work, CancellationToken ct)
        where T : notnull =>
        Answer("look", LooksPerMinute, async me =>
        {
            var user = await Requester(me, ct).ConfigureAwait(false);
            return (type == "movie" ? user.Movies : user.Shows) ? await work(user, type).ConfigureAwait(false) : throw NotAllowed();
        });

    private static SeerrException NotAllowed() => new(403, "Your account isn't allowed to request this.");

    private async Task<SeerrUser> Requester(Guid me, CancellationToken ct)
    {
        var user = await seerr.FindUser(me, ct).ConfigureAwait(false);
        return user is { Movies: true } or { Shows: true } ? user : throw NotAllowed();
    }

    private async Task<ActionResult> Answer(string kind, int perMinute, Func<Guid, Task<object>> work)
    {
        // A Jellyfin API key belongs to nobody, so it has nobody's permissions here.
        if (HttpContext.User.FindFirst("Jellyfin-IsApiKey")?.Value is not "False"
            || !Guid.TryParse(HttpContext.User.FindFirst("Jellyfin-UserId")?.Value, out var me)
            || me == Guid.Empty)
        {
            return Problem(403, "Sign in as a user to do this.");
        }

        if (!limit.Allow(me, kind, perMinute))
        {
            return Problem(429, "That was a lot at once. Wait a minute and try again.");
        }

        try
        {
            Response.Headers.CacheControl = "no-store";
            return new JsonResult(await work(me).ConfigureAwait(false));
        }
        catch (SeerrException e)
        {
            return Problem(e.Status, e.Message);
        }
    }

    private static ContentResult Problem(int status, string text) =>
        new() { StatusCode = status, Content = text, ContentType = "text/plain; charset=utf-8" };
}
