using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Manubrium.Requests;

/// <summary>A problem whose message is safe to show to the person using the app.</summary>
public class SeerrException(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
}

public record SeerrUser(int Id, bool Movies, bool Shows);

public record Title(int Id, string Type, string Name, string? Year, string? Overview, string? Poster, string State);

public record TitlePage(int Page, int TotalPages, IReadOnlyList<Title> Results);

public record Season(int Number, string Name, int Episodes, string State);

/// <summary><c>Kind</c>: theaters, digital, disc or release for movies; first or next (episode) for shows. <c>Day</c>: yyyy-MM-dd.</summary>
public record KeyDate(string Kind, string Day);

/// <summary>What Seerr's own page says about a title. <c>Tmdb</c> is out of 100.</summary>
public record About(string? Backdrop, string? Rated, int? Minutes, int? Seasons, IReadOnlyList<string> Genres, string? Status, IReadOnlyList<KeyDate> Dates, int? Tmdb);

/// <summary>Rotten Tomatoes out of 100, and IMDb out of 10 (Seerr has that for movies only).</summary>
public record Ratings(int? Critics, bool CriticsFresh, int? Audience, bool AudienceFresh, double? Imdb);

/// <summary>
/// Everything the plugin can ask of Seerr. There is no "forward this path" call: each method builds its own
/// address from checked numbers and an escaped search text, and copies only named fields out of the answer.
/// </summary>
public partial class SeerrClient : IDisposable
{
    private readonly HttpClient _http;
    private readonly Func<PluginConfiguration> _config;

    public SeerrClient()
        : this(
            new SocketsHttpHandler
            {
                AllowAutoRedirect = false, // a redirect could carry the key to another machine
                UseProxy = false,
                UseCookies = false,
                ConnectCallback = SeerrAddress.ConnectAsync,
                ConnectTimeout = TimeSpan.FromSeconds(5),
                PooledConnectionLifetime = TimeSpan.FromMinutes(5),
                MaxConnectionsPerServer = 8,
            },
            () => Plugin.Instance!.Configuration)
    {
    }

    internal SeerrClient(HttpMessageHandler handler, Func<PluginConfiguration> config)
    {
        _http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(20), MaxResponseContentBufferSize = 4 * 1024 * 1024 };
        _config = config;
    }

    /// <summary>The Seerr account linked to this Jellyfin account, or null if there is none.</summary>
    public async Task<SeerrUser?> FindUser(Guid jellyfinUser, CancellationToken ct)
    {
        if (jellyfinUser == Guid.Empty)
        {
            return null;
        }

        // Made as Seerr's owner, like Approve below: it only looks up who somebody is.
        using var res = await Send(HttpMethod.Get, "user/jellyfin/" + jellyfinUser.ToString("N"), null, null, ct).ConfigureAwait(false);
        if (res.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }

        using var doc = await Read(res, ct).ConfigureAwait(false);
        var u = doc.RootElement;
        // Trust the answer only if it names the same person.
        if (Int(u, "id") is not > 0 || !Guid.TryParse(Text(u, "jellyfinUserId"), out var linked) || linked != jellyfinUser)
        {
            return null;
        }

        var p = u.TryGetProperty("permissions", out var pe) && pe.TryGetInt64(out var bits) ? bits : 0;
        const long Admin = 2, Any = 32, Movie = 262144, Tv = 524288; // Seerr's Permission enum
        return new SeerrUser(Int(u, "id")!.Value, (p & (Admin | Any | Movie)) != 0, (p & (Admin | Any | Tv)) != 0);
    }

    public Task<TitlePage> Trending(SeerrUser user, int page, CancellationToken ct) =>
        Titles(user, "discover/trending?page=" + Num(page), ct);

    public Task<TitlePage> Search(SeerrUser user, string text, int page, CancellationToken ct) =>
        Titles(user, "search?query=" + Uri.EscapeDataString(text) + "&page=" + Num(page), ct);

    public async Task<IReadOnlyList<Season>> Seasons(SeerrUser user, int tvId, CancellationToken ct)
    {
        using var res = await Send(HttpMethod.Get, "tv/" + Num(tvId), user, null, ct).ConfigureAwait(false);
        using var doc = await Read(res, ct).ConfigureAwait(false);
        var states = new Dictionary<int, string>();
        if (doc.RootElement.TryGetProperty("mediaInfo", out var media) && media.ValueKind == JsonValueKind.Object)
        {
            // seasons somebody asked for (3 = declined, 5 = finished: those can be asked for again)
            foreach (var r in List(media, "requests"))
            {
                if (Int(r, "status") is 3 or 5 || (r.TryGetProperty("is4k", out var k) && k.ValueKind == JsonValueKind.True))
                {
                    continue;
                }

                foreach (var s in List(r, "seasons"))
                {
                    states[Int(s, "seasonNumber") ?? -1] = "requested";
                }
            }

            foreach (var s in List(media, "seasons"))
            {
                var state = State(Int(s, "status"));
                if (state != "none")
                {
                    states[Int(s, "seasonNumber") ?? -1] = state;
                }
            }
        }

        return List(doc.RootElement, "seasons")
            .Where(s => Int(s, "seasonNumber") > 0 && Int(s, "episodeCount") > 0)
            .Select(s => new Season(
                Int(s, "seasonNumber")!.Value,
                Clip(Text(s, "name"), 100) ?? "Season " + Num(Int(s, "seasonNumber")!.Value),
                Int(s, "episodeCount")!.Value,
                states.GetValueOrDefault(Int(s, "seasonNumber")!.Value, "none")))
            .ToList();
    }

    public async Task<About> About(SeerrUser user, string type, int id, CancellationToken ct)
    {
        var movie = type == "movie";
        using var res = await Send(HttpMethod.Get, (movie ? "movie/" : "tv/") + Num(id), user, null, ct).ConfigureAwait(false);
        using var doc = await Read(res, ct).ConfigureAwait(false);
        var t = doc.RootElement;
        var dates = new List<KeyDate>();
        void Add(string kind, string? date)
        {
            if (date?.Length >= 10 && DateOnly.TryParseExact(date[..10], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            {
                dates.Add(new KeyDate(kind, date[..10]));
            }
        }

        // Age ratings and release dates are those of the US, as in Seerr unless another region is chosen there.
        string? rated;
        if (movie)
        {
            var releases = List(Part(t, "releases"), "results").Where(r => Text(r, "iso_3166_1") == "US").SelectMany(r => List(r, "release_dates")).ToList();
            rated = releases.Select(r => Text(r, "certification")).FirstOrDefault(c => c is not null);
            foreach (var (kind, number) in new[] { ("theaters", 3), ("digital", 4), ("disc", 5) })
            {
                Add(kind, releases.Where(r => Int(r, "type") == number).Select(r => Text(r, "release_date")).FirstOrDefault(d => d is not null));
            }

            if (dates.Count == 0)
            {
                Add("release", Text(t, "releaseDate"));
            }
        }
        else
        {
            rated = List(Part(t, "contentRatings"), "results").Where(r => Text(r, "iso_3166_1") == "US").Select(r => Text(r, "rating")).FirstOrDefault(c => c is not null);
            Add("first", Text(t, "firstAirDate"));
            Add("next", Text(Part(t, "nextEpisodeToAir"), "airDate"));
        }

        return new About(
            Picture(Text(t, "backdropPath")),
            Clip(rated, 20),
            movie && Int(t, "runtime") is > 0 and var minutes ? minutes : null,
            !movie && Int(t, "numberOfSeasons") is > 0 and var seasons ? seasons : null,
            List(t, "genres").Select(g => Clip(Text(g, "name"), 40)).OfType<string>().Take(4).ToList(),
            Clip(Text(t, "status"), 40),
            dates,
            Int(t, "voteCount") > 0 && Number(t, "voteAverage") is { } votes ? Score(votes * 10) : null);
    }

    /// <summary>Seerr looks these up elsewhere, so they can be slow or missing. Missing ones are simply left out.</summary>
    public async Task<Ratings> Ratings(SeerrUser user, string type, int id, CancellationToken ct)
    {
        var movie = type == "movie";
        using var res = await Send(HttpMethod.Get, movie ? "movie/" + Num(id) + "/ratingscombined" : "tv/" + Num(id) + "/ratings", user, null, ct).ConfigureAwait(false);
        if (res.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.InternalServerError)
        {
            return new Ratings(null, false, null, false, null);
        }

        using var doc = await Read(res, ct).ConfigureAwait(false);
        var rt = movie ? Part(doc.RootElement, "rt") : doc.RootElement;
        var critics = Text(rt, "criticsRating");
        var audience = Text(rt, "audienceRating");
        return new Ratings(
            critics is null ? null : Score(Number(rt, "criticsScore")),
            critics is not null and not "Rotten",
            audience is null || Number(rt, "audienceScore") is not > 0 ? null : Score(Number(rt, "audienceScore")),
            audience is not null and not "Spilled",
            Number(Part(doc.RootElement, "imdb"), "criticsScore") is > 0 and <= 10 and var imdb ? Math.Round(imdb, 1) : null);
    }

    /// <summary>Asks for a title as this person, so Seerr applies their own permissions, limits and approval rules.</summary>
    /// <returns>True if it was approved right away.</returns>
    public async Task<bool> Request(SeerrUser user, string type, int id, IReadOnlyCollection<int>? seasons, CancellationToken ct)
    {
        // Only these fields ever go out: no 4K, other user, server, folder, quality profile or limit override.
        object body = type == "tv"
            ? new { mediaType = "tv", mediaId = id, seasons }
            : new { mediaType = "movie", mediaId = id };
        using var res = await Send(HttpMethod.Post, "request", user, JsonContent.Create(body), ct).ConfigureAwait(false);
        switch (res.StatusCode)
        {
            case HttpStatusCode.Conflict:
            case HttpStatusCode.Accepted: // Seerr's answer when every chosen season is already there
                throw new SeerrException(409, "This has already been requested.");
            case HttpStatusCode.Forbidden:
                var why = await res.Content.ReadAsStringAsync(ct).ConfigureAwait(false);
                throw new SeerrException(
                    403,
                    why.Contains("Quota", StringComparison.OrdinalIgnoreCase) ? "You have reached your request limit. Try again later."
                    : why.Contains("blocklist", StringComparison.OrdinalIgnoreCase) ? "This title can't be requested on this server."
                    : why.Contains("csrf", StringComparison.OrdinalIgnoreCase) ? "Seerr's CSRF protection is blocking requests. The server owner needs to turn it off in Seerr's network settings."
                    : "Your account isn't allowed to request this.");
        }

        using var doc = await Read(res, ct).ConfigureAwait(false);
        if (Int(doc.RootElement, "status") == 2)
        {
            return true;
        }

        // Asked for as the person first, so their permissions and limits have already been applied.
        return _config().AutoApprove && Int(doc.RootElement, "id") is > 0 and var made && await Approve(made, ct).ConfigureAwait(false);
    }

    /// <summary>Approves, as Seerr's owner, the request that was just made. If that fails it simply stays waiting.</summary>
    private async Task<bool> Approve(int request, CancellationToken ct)
    {
        try
        {
            using var res = await Send(HttpMethod.Post, "request/" + Num(request) + "/approve", null, null, ct).ConfigureAwait(false);
            return res.StatusCode == HttpStatusCode.OK;
        }
        catch (SeerrException)
        {
            return false;
        }
    }

    private async Task<TitlePage> Titles(SeerrUser user, string path, CancellationToken ct)
    {
        using var res = await Send(HttpMethod.Get, path, user, null, ct).ConfigureAwait(false);
        using var doc = await Read(res, ct).ConfigureAwait(false);
        var list = new List<Title>();
        foreach (var r in List(doc.RootElement, "results"))
        {
            var type = Text(r, "mediaType");
            var movie = type == "movie";
            var name = Clip(Text(r, movie ? "title" : "name"), 300);
            if ((!movie && type != "tv") || Int(r, "id") is not > 0 || name is null
                || (r.TryGetProperty("adult", out var adult) && adult.ValueKind == JsonValueKind.True)
                || !(movie ? user.Movies : user.Shows))
            {
                continue;
            }

            // Seerr's trending list can attach a show's status to a movie with the same number
            var state = r.TryGetProperty("mediaInfo", out var m) && m.ValueKind == JsonValueKind.Object && Text(m, "mediaType") == type
                ? State(Int(m, "status"))
                : "none";
            var date = Text(r, movie ? "releaseDate" : "firstAirDate");
            list.Add(new Title(
                Int(r, "id")!.Value,
                type!,
                name,
                date?.Length >= 4 ? date[..4] : null,
                Clip(Text(r, "overview"), 2000),
                Picture(Text(r, "posterPath")),
                state));
        }

        return new TitlePage(Int(doc.RootElement, "page") ?? 1, Int(doc.RootElement, "totalPages") ?? 1, list);
    }

    private async Task<HttpResponseMessage> Send(HttpMethod method, string path, SeerrUser? user, HttpContent? body, CancellationToken ct)
    {
        var config = _config();
        if (config.SeerrUrl.Length == 0 || config.ApiKey.Length == 0)
        {
            throw new SeerrException(503, "Requests aren't set up on this server.");
        }

        using var req = new HttpRequestMessage(method, config.SeerrUrl + "/api/v1/" + path) { Content = body };
        req.Headers.Add("X-API-Key", config.ApiKey);
        if (user is not null)
        {
            // Without this header, or with an empty one, Seerr treats the call as coming from its owner.
            if (user.Id <= 0)
            {
                throw new InvalidOperationException("No Seerr user.");
            }

            req.Headers.Add("X-API-User", Num(user.Id));
        }

        try
        {
            return await _http.SendAsync(req, ct).ConfigureAwait(false);
        }
        catch (Exception e) when (e is HttpRequestException || (e is OperationCanceledException && !ct.IsCancellationRequested))
        {
            throw new SeerrException(502, "The request service can't be reached right now.");
        }
    }

    private static async Task<JsonDocument> Read(HttpResponseMessage res, CancellationToken ct)
    {
        // Never passed on as 401: apps would take that as being signed out of Jellyfin.
        if (res.StatusCode is not (HttpStatusCode.OK or HttpStatusCode.Created))
        {
            throw res.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden
                ? new SeerrException(502, "Seerr turned the server down. Its API key may be wrong.")
                : new SeerrException(502, "The request service had a problem. Try again later.");
        }

        try
        {
            var doc = await JsonDocument.ParseAsync(await res.Content.ReadAsStreamAsync(ct).ConfigureAwait(false), default, ct).ConfigureAwait(false);
            if (doc.RootElement.ValueKind == JsonValueKind.Object)
            {
                return doc;
            }

            doc.Dispose();
        }
        catch (JsonException)
        {
            // answered below
        }

        throw new SeerrException(502, "That address answered, but not like Seerr does.");
    }

    // Seerr's MediaStatus enum
    private static string State(int? status) => status switch
    {
        2 => "requested",
        3 => "processing",
        4 => "partial",
        5 => "available",
        6 => "blocked",
        _ => "none",
    };

    private static string? Picture(string? path) => path is not null && PicturePath().IsMatch(path) ? path : null;

    private static int? Score(double? n) => n is >= 0 and <= 100 ? (int)Math.Round(n.Value, MidpointRounding.AwayFromZero) : null;

    private static string Num(int n) => n.ToString(CultureInfo.InvariantCulture);

    /// <summary>The object with this name, or nothing to read from.</summary>
    private static JsonElement Part(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Object ? v : default;

    private static double? Number(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetDouble(out var n) ? n : null;

    private static string? Text(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String && v.GetString() is { Length: > 0 } s ? s : null;

    private static int? Int(JsonElement e, string name) =>
        e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n) ? n : null;

    private static IEnumerable<JsonElement> List(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Array
            ? v.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.Object)
            : [];

    private static string? Clip(string? s, int max) => s?.Length > max ? s[..max] : s;

    [GeneratedRegex(@"^/[A-Za-z0-9_-]{1,80}\.(jpg|png|webp)\z")]
    private static partial Regex PicturePath();

    public void Dispose()
    {
        _http.Dispose();
        GC.SuppressFinalize(this);
    }
}
