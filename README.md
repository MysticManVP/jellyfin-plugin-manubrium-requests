# Manubrium Requests

A Jellyfin plugin that lets people ask for movies and shows, without putting Seerr on the internet.
It adds an **Add movies or shows** button to Jellyfin's web page, and to the
[Manubrium](https://github.com/MysticManVP/manubrium) desktop app.

```
app or browser  ──►  Jellyfin (this plugin)  ──►  Seerr
   anywhere            already reachable          home network only
```

Needs Jellyfin 12 and Seerr 3. Written against Seerr 3.5's API.

## What people get

- Popular titles, search, and what is already requested or in the library
- What Seerr knows about a title: ratings, age rating, genres, status and release dates (those of the US)
- Season picking for shows
- Requests made as themselves, so Seerr's own permissions and limits apply
- No button at all if their account can't request in Seerr

## Install

1. In Jellyfin, open Dashboard, Plugins and add a repository (Manage Repositories) with this address:
   ```
   https://raw.githubusercontent.com/MysticManVP/jellyfin-plugin-manubrium-requests/main/manifest.json
   ```
2. Find **Manubrium Requests** in the plugin list and install it.
3. Restart Jellyfin.
4. Open Dashboard, Plugins, Manubrium Requests. Enter Seerr's address (like `http://192.168.1.10:5055`)
   and its API key (Seerr: Settings, General), then press **Save and test**.
5. In Seerr, import the people who may request (Users, Import Jellyfin Users) and give them the Request permission.

If your router forwards Seerr's port, remove that. If Seerr's CSRF protection is on, turn it off: it blocks
every program that uses Seerr's API key, this one included.

The button in the desktop app needs a Manubrium version that has it (newer than 0.2.2).

To remove the plugin, uninstall it under Dashboard, Plugins and restart. No Jellyfin files are changed.

## Options

| Option | Default | |
| --- | --- | --- |
| Approve requests automatically | Off | Requests are approved as soon as they are made. Limits in Seerr still apply. |
| Show the button in Jellyfin's web page | On | It is added while the page is sent; nothing on disk changes. |

## Security

- **Sign-in needed.** Every route needs a signed-in Jellyfin user. Jellyfin API keys are refused.
- **Who is asking comes from the sign-in**, never from what the app sends. If the account isn't linked to a
  Seerr account that may request, everything is refused.
- **No pass-through.** There are only six things the plugin can do: say what you may request, list popular
  titles, search, tell about a title, list a show's seasons, and make a request (and approve it, if you turned that on). It can't be steered to any other part of Seerr.
  4K, server, folder, quality and "on behalf of" options are never sent.
- **Answers are trimmed** to titles, descriptions, pictures, ratings, dates and status. Who requested what stays in Seerr.
- **The Seerr key is never shown again** after saving, even to administrators, and is dropped if the address
  changes. It is stored encrypted: on Windows only the account Jellyfin runs as can open it. On Linux and
  macOS the key to it is in a folder only that account can read.
- **Only home network addresses** are connected to, checked at the moment of connecting. Redirects and
  proxies are not followed.
- **Limits**: 10 requests, 60 searches and 120 lookups of a title per person per minute, and small message sizes.

What it can't protect against:

- Seerr's API key has full control of Seerr. Someone who takes over the Jellyfin server, its account or an
  administrator's sign-in is past this plugin's defenses. Keep Jellyfin updated and use HTTPS and strong passwords.
- With an `http://` address, the key crosses your home network unencrypted. Running Seerr on the same machine avoids that.
- Pictures load from TMDB's picture server (`image.tmdb.org`), which sees the viewer's IP address.

## Routes

All under `/Manubrium/Requests`: `GET /Status`, `GET /Trending?page=`, `GET /Search?query=&page=`,
`GET /Movies/{tmdbId}`, `GET /Shows/{tmdbId}`, `GET /Movies/{tmdbId}/Ratings`, `GET /Shows/{tmdbId}/Ratings`,
`GET /Shows/{tmdbId}/Seasons`, `POST /` with `{ "Type": "movie" | "tv", "Id": 603, "Seasons": [1, 2] }`,
and `POST /Test` for administrators.

## Build and release

```
dotnet test test
dotnet build -c Release src
```

For a release, zip `src/bin/Release/net10.0/Manubrium.Requests.dll` on its own, attach it to a GitHub release,
and add the version to the top of `versions` in `manifest.json` with the zip's address and MD5 checksum.

## License

[GPL-3.0](LICENSE). Not affiliated with Jellyfin or Seerr.
