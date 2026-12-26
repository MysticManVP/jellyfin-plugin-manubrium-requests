using System.Net;
using System.Text;
using System.Text.Json;
using Xunit;

namespace Manubrium.Requests.Tests;

public class Tests
{
    private static readonly Guid Me = Guid.Parse("11111111111111111111111111111111");

    private sealed class Fake(Func<HttpRequestMessage, (int Status, string Body)> answer) : HttpMessageHandler
    {
        public List<(string Line, string? User, string? Body)> Seen { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct)
        {
            Seen.Add((r.Method + " " + r.RequestUri!.AbsoluteUri, r.Headers.TryGetValues("X-API-User", out var u) ? u.Single() : null, r.Content is null ? null : await r.Content.ReadAsStringAsync(ct)));
            var (status, body) = answer(r);
            return new HttpResponseMessage((HttpStatusCode)status) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        }
    }

    private static SeerrClient Client(Fake fake) =>
        new(fake, () => new PluginConfiguration { SeerrUrl = "http://127.0.0.1:5055", ApiKey = "KEY" });

    [Theory]
    [InlineData("127.0.0.1", true)]
    [InlineData("192.168.1.10", true)]
    [InlineData("10.9.8.7", true)]
    [InlineData("172.31.0.1", true)]
    [InlineData("::ffff:192.168.1.10", true)]
    [InlineData("fd00::1", true)]
    [InlineData("172.32.0.1", false)]
    [InlineData("8.8.8.8", false)]
    [InlineData("::ffff:8.8.8.8", false)]
    [InlineData("169.254.169.254", false)]
    [InlineData("0.0.0.0", false)]
    [InlineData("2606:4700::1111", false)]
    public void Only_connects_inside_the_home_network(string ip, bool ok) => Assert.Equal(ok, SeerrAddress.IsPrivate(IPAddress.Parse(ip)));

    [Theory]
    [InlineData("ftp://192.168.1.1")]
    [InlineData("file:///c:/x")]
    [InlineData("http://user:pw@192.168.1.1")]
    [InlineData("http://192.168.1.1/admin")]
    [InlineData("http://192.168.1.1/?a=b")]
    [InlineData("192.168.1.1:5055")]
    public void Refuses_odd_addresses(string url) => Assert.Throws<ArgumentException>(() => SeerrAddress.Normalize(url));

    [Fact]
    public async Task Real_connections_to_public_addresses_are_refused()
    {
        using var http = new HttpClient(new SocketsHttpHandler { ConnectCallback = SeerrAddress.ConnectAsync, UseProxy = false });
        var e = await Assert.ThrowsAsync<HttpRequestException>(() => http.GetAsync("http://8.8.8.8/"));
        Assert.Contains("home network", e.Message);
    }

    [Fact]
    public void Key_is_never_readable_and_does_not_follow_a_changed_address()
    {
        var old = new PluginConfiguration { SeerrUrl = "http://10.0.0.2:5055", ApiKey = "SECRET" };
        Assert.DoesNotContain("SECRET", JsonSerializer.Serialize(old));
        Assert.Equal("SECRET", Plugin.Merge(old, new() { SeerrUrl = "http://10.0.0.2:5055/" }).ApiKey);
        Assert.Equal("", Plugin.Merge(old, new() { SeerrUrl = "http://10.0.0.66:5055" }).ApiKey);
        var next = Plugin.Merge(old, new() { SeerrUrl = "http://10.0.0.3:5055", NewApiKey = "NEW" });
        Assert.Equal("NEW", next.ApiKey);
        Assert.Equal("", next.NewApiKey);
        Assert.Throws<ArgumentException>(() => Plugin.Merge(old, new() { SeerrUrl = "", NewApiKey = "a\r\nX: y" }));
    }

    [Theory]
    [InlineData(404, "{}")]
    [InlineData(200, """{"id":1,"permissions":2}""")]
    [InlineData(200, """{"id":1,"permissions":2,"jellyfinUserId":"22222222222222222222222222222222"}""")]
    [InlineData(200, """{"id":0,"permissions":2,"jellyfinUserId":"11111111111111111111111111111111"}""")]
    public async Task Nobody_is_matched_to_the_wrong_account(int status, string body) =>
        Assert.Null(await Client(new Fake(_ => (status, body))).FindUser(Me, default));

    [Fact]
    public async Task Never_acts_without_a_real_user()
    {
        var fake = new Fake(_ => (200, "{}"));
        Assert.Null(await Client(fake).FindUser(Guid.Empty, default));
        await Assert.ThrowsAsync<InvalidOperationException>(() => Client(fake).Search(new SeerrUser(0, true, true), "x", 1, default));
        Assert.Empty(fake.Seen);
    }

    [Theory]
    [InlineData(0, false, false)]
    [InlineData(2, true, true)]
    [InlineData(32, true, true)]
    [InlineData(262144, true, false)]
    [InlineData(524288, false, true)]
    [InlineData(4194304, false, false)]
    public async Task Reads_permissions(long bits, bool movies, bool shows)
    {
        var fake = new Fake(_ => (200, $$"""{"id":7,"permissions":{{bits}},"jellyfinUserId":"11111111111111111111111111111111"}"""));
        Assert.Equal(new SeerrUser(7, movies, shows), await Client(fake).FindUser(Me, default));
    }

    [Fact]
    public async Task Search_text_cannot_change_the_address_and_private_fields_stay_behind()
    {
        var fake = new Fake(_ => (200, """
            {"page":1,"totalPages":2,"results":[
              {"id":5,"mediaType":"movie","title":"A","releaseDate":"1999-01-01","posterPath":"/abc.jpg","mediaInfo":{"mediaType":"movie","status":5,"requests":[{"requestedBy":{"email":"someone"}}]}},
              {"id":6,"mediaType":"tv","name":"B","posterPath":"//evil.example/x.jpg","mediaInfo":{"mediaType":"movie","status":5}},
              {"id":7,"mediaType":"movie","title":"C","adult":true},
              {"id":8,"mediaType":"person","name":"D"}]}
            """));
        var page = await Client(fake).Search(new SeerrUser(7, true, true), "a&page=9/../../settings#?é", 1, default);
        Assert.Equal("GET http://127.0.0.1:5055/api/v1/search?query=a%26page%3D9%2F..%2F..%2Fsettings%23%3F%C3%A9&page=1", fake.Seen[0].Line);
        Assert.Equal("7", fake.Seen[0].User);
        Assert.Equal([5, 6], page.Results.Select(r => r.Id));
        Assert.Equal(("/abc.jpg", "available", "1999"), (page.Results[0].Poster, page.Results[0].State, page.Results[0].Year));
        Assert.Equal((null, "none"), (page.Results[1].Poster, page.Results[1].State));
        Assert.DoesNotContain("someone", JsonSerializer.Serialize(page));
    }

    [Fact]
    public async Task Request_sends_only_the_basics_as_that_user()
    {
        var fake = new Fake(_ => (201, """{"status":1}"""));
        Assert.False(await Client(fake).Request(new SeerrUser(7, true, true), "tv", 9, [1, 2], default));
        Assert.Equal(("POST http://127.0.0.1:5055/api/v1/request", "7", """{"mediaType":"tv","mediaId":9,"seasons":[1,2]}"""), fake.Seen[0]);
    }

    [Theory]
    [InlineData(false, 1, 200, false, 1)] // off: waits
    [InlineData(true, 1, 200, true, 2)]
    [InlineData(true, 2, 200, true, 1)] // Seerr had already approved it
    [InlineData(true, 1, 500, false, 2)] // could not approve: still requested, waiting
    public async Task Auto_approve(bool on, int status, int approve, bool approved, int calls)
    {
        var fake = new Fake(r => r.RequestUri!.AbsolutePath.EndsWith("/approve") ? (approve, "{}") : (201, $$"""{"id":44,"status":{{status}}}"""));
        var client = new SeerrClient(fake, () => new PluginConfiguration { SeerrUrl = "http://127.0.0.1:5055", ApiKey = "KEY", AutoApprove = on });
        Assert.Equal(approved, await client.Request(new SeerrUser(7, true, true), "movie", 9, null, default));
        Assert.Equal(calls, fake.Seen.Count);
        Assert.Equal("7", fake.Seen[0].User); // always asked for as the person
        if (calls == 2)
        {
            Assert.Equal(("POST http://127.0.0.1:5055/api/v1/request/44/approve", null, null), fake.Seen[1]);
        }
    }

    [Fact]
    public async Task Auto_approve_never_gets_past_a_refusal()
    {
        var fake = new Fake(_ => (403, """{"message":"Movie Quota exceeded."}"""));
        var client = new SeerrClient(fake, () => new PluginConfiguration { SeerrUrl = "http://127.0.0.1:5055", ApiKey = "KEY", AutoApprove = true });
        await Assert.ThrowsAsync<SeerrException>(() => client.Request(new SeerrUser(7, true, true), "movie", 9, null, default));
        Assert.Single(fake.Seen);
        Assert.False(new PluginConfiguration().AutoApprove);
        Assert.True(Plugin.Merge(new(), new() { AutoApprove = true }).AutoApprove);
    }

    [Theory]
    [InlineData(202, 409)]
    [InlineData(409, 409)]
    [InlineData(403, 403)]
    [InlineData(500, 502)]
    [InlineData(401, 502)]
    [InlineData(302, 502)]
    public async Task Problems_are_translated(int seerr, int shown)
    {
        var e = await Assert.ThrowsAsync<SeerrException>(() => Client(new Fake(_ => (seerr, """{"message":"internal detail"}"""))).Request(new SeerrUser(7, true, true), "movie", 9, null, default));
        Assert.Equal(shown, e.Status);
        Assert.DoesNotContain("internal", e.Message);
    }

    [Fact]
    public async Task Seasons_show_what_is_taken()
    {
        var fake = new Fake(_ => (200, """
            {"seasons":[{"seasonNumber":0,"episodeCount":3},{"seasonNumber":1,"episodeCount":8,"name":"Season 1"},{"seasonNumber":2,"episodeCount":8},{"seasonNumber":3,"episodeCount":8},{"seasonNumber":4,"episodeCount":0}],
             "mediaInfo":{"seasons":[{"seasonNumber":1,"status":5},{"seasonNumber":2,"status":1}],
               "requests":[{"status":1,"seasons":[{"seasonNumber":2}]},{"status":3,"seasons":[{"seasonNumber":3}]}]}}
            """));
        var s = await Client(fake).Seasons(new SeerrUser(7, true, true), 9, default);
        Assert.Equal([(1, "available"), (2, "requested"), (3, "none")], s.Select(x => (x.Number, x.State)));
    }

    [Fact]
    public async Task Tells_about_a_movie()
    {
        var fake = new Fake(_ => (200, """
            {"backdropPath":"/b.jpg","runtime":160,"status":"Released","releaseDate":"2026-12-16","voteAverage":7.44,"voteCount":9,
             "genres":[{"id":1,"name":"Adventure"}],"mediaInfo":{"requests":[{"requestedBy":{"email":"someone"}}]},
             "releases":{"results":[{"iso_3166_1":"DE","release_dates":[{"certification":"12","type":3,"release_date":"2026-12-17T00:00:00.000Z"}]},
               {"iso_3166_1":"US","release_dates":[{"certification":"","type":1,"release_date":"2026-12-10T00:00:00.000Z"},{"certification":"PG-13","type":4,"release_date":"2026-12-23T00:00:00.000Z"},{"type":3,"release_date":"2026-12-18T00:00:00.000Z"}]}]}}
            """));
        var a = await Client(fake).About(new SeerrUser(7, true, true), "movie", 9, default);
        Assert.Equal(("GET http://127.0.0.1:5055/api/v1/movie/9", "7", null), fake.Seen[0]);
        Assert.Equal(("/b.jpg", "PG-13", 160, null, "Released", 74), (a.Backdrop, a.Rated, a.Minutes, a.Seasons, a.Status, a.Tmdb));
        Assert.Equal(["Adventure"], a.Genres);
        Assert.Equal([new("theaters", "2026-12-18"), new("digital", "2026-12-23")], a.Dates);
        Assert.DoesNotContain("someone", JsonSerializer.Serialize(a));
    }

    [Fact]
    public async Task Tells_about_a_show_and_copes_with_nothing()
    {
        var fake = new Fake(_ => (200, """
            {"backdropPath":"//evil.example/x.jpg","numberOfSeasons":5,"status":"Returning Series","firstAirDate":"2021-03-14","nextEpisodeToAir":{"airDate":"2027-01-09"},
             "contentRatings":{"results":[{"iso_3166_1":"US","rating":"TV-14"}]},"voteAverage":0,"voteCount":0}
            """));
        var a = await Client(fake).About(new SeerrUser(7, true, true), "tv", 9, default);
        Assert.Equal((null, "TV-14", null, 5, null), (a.Backdrop, a.Rated, a.Minutes, a.Seasons, a.Tmdb));
        Assert.Equal([new("first", "2021-03-14"), new("next", "2027-01-09")], a.Dates);
        foreach (var type in new[] { "movie", "tv" })
        {
            var none = await Client(new Fake(_ => (200, """{"releases":null,"nextEpisodeToAir":null,"releaseDate":"soon","genres":null}"""))).About(new SeerrUser(7, true, true), type, 9, default);
            Assert.Empty(none.Dates);
            Assert.Empty(none.Genres);
        }
    }

    [Theory]
    [InlineData("movie", 200, """{"rt":{"criticsRating":"Certified Fresh","criticsScore":78,"audienceRating":"Spilled","audienceScore":40},"imdb":{"criticsScore":7.5}}""", 78, true, 40, false, 7.5)]
    [InlineData("movie", 200, """{"imdb":{"criticsScore":7.5}}""", null, false, null, false, 7.5)]
    [InlineData("tv", 200, """{"criticsRating":"Rotten","criticsScore":0,"audienceScore":0}""", 0, false, null, false, null)]
    [InlineData("tv", 404, "{}", null, false, null, false, null)]
    [InlineData("movie", 500, "{}", null, false, null, false, null)]
    public async Task Reads_ratings(string type, int status, string body, int? critics, bool fresh, int? audience, bool upright, double? imdb)
    {
        var fake = new Fake(_ => (status, body));
        Assert.Equal(new Ratings(critics, fresh, audience, upright, imdb), await Client(fake).Ratings(new SeerrUser(7, true, true), type, 9, default));
        Assert.EndsWith(type == "tv" ? "/tv/9/ratings" : "/movie/9/ratingscombined", fake.Seen[0].Line);
    }

    [Fact]
    public void Web_page_gets_the_script_once_and_only_where_expected()
    {
        var page = WebPage.AddTo("<html><body>x</body></html>");
        Assert.StartsWith("<html><body>x<script id=\"manubrium-requests\">", page);
        Assert.EndsWith("</script></body></html>", page);
        Assert.Equal(2, page!.Split("</script").Length);
        Assert.Null(WebPage.AddTo(page));
        Assert.Null(WebPage.AddTo("not a page"));
        Assert.True(new PluginConfiguration().WebButton);
        Assert.False(Plugin.Merge(new(), new() { WebButton = false }).WebButton);

        static bool Hit(string method, string path)
        {
            var c = new Microsoft.AspNetCore.Http.DefaultHttpContext();
            c.Request.Method = method;
            c.Request.Path = path;
            return WebPage.IsStartPage(c.Request);
        }

        Assert.True(Hit("GET", "/web/"));
        Assert.True(Hit("GET", "/jellyfin/web/index.html"));
        Assert.False(Hit("POST", "/web/"));
        Assert.False(Hit("GET", "/web/main.jellyfin.bundle.js"));
        Assert.False(Hit("GET", "/Items"));
    }

    [Fact]
    public void Stored_key_is_encrypted()
    {
        var a = Directory.CreateTempSubdirectory("mrq").FullName;
        var b = Directory.CreateTempSubdirectory("mrq").FullName;
        try
        {
            var locked = new KeyLock(a).Close("SECRET");
            Assert.DoesNotContain("SECRET", locked);
            Assert.Equal("SECRET", new KeyLock(a).Open(locked)); // as after a restart
            Assert.Equal("", new KeyLock(b).Open(locked)); // the settings file alone is no use
            Assert.Equal("", new KeyLock(a).Open("SECRET"));
            Assert.Equal("", new KeyLock(a).Close(""));
            if (OperatingSystem.IsWindows())
            {
                Assert.All(Directory.GetFiles(a), f => Assert.Contains("DpapiXmlDecryptor", File.ReadAllText(f)));
            }

            using var xml = new StringWriter();
            new System.Xml.Serialization.XmlSerializer(typeof(PluginConfiguration)).Serialize(xml, new PluginConfiguration { ApiKey = "SECRET", NewApiKey = "SECRET", LockedKey = locked });
            Assert.DoesNotContain("SECRET", xml.ToString());
            Assert.Contains(locked, xml.ToString());
            Assert.DoesNotContain(locked, JsonSerializer.Serialize(new PluginConfiguration { LockedKey = locked }));
        }
        finally
        {
            Directory.Delete(a, true);
            Directory.Delete(b, true);
        }
    }

    [Fact]
    public void Rate_limit_is_per_person_and_resets()
    {
        var r = new RateLimit();
        Assert.True(r.Allow(Me, "ask", 2, 5));
        Assert.True(r.Allow(Me, "ask", 2, 5));
        Assert.False(r.Allow(Me, "ask", 2, 5));
        Assert.True(r.Allow(Guid.NewGuid(), "ask", 2, 5));
        Assert.True(r.Allow(Me, "ask", 2, 6));
    }
}
