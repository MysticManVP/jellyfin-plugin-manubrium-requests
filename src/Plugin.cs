using System.Text.Json.Serialization;
using System.Xml.Serialization;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;

namespace Manubrium.Requests;

public class PluginConfiguration : BasePluginConfiguration
{
    public string SeerrUrl { get; set; } = string.Empty;

    /// <summary>Approve what people ask for right away. Off unless an administrator turns it on.</summary>
    public bool AutoApprove { get; set; }

    /// <summary>Also show the button in Jellyfin's own web page.</summary>
    public bool WebButton { get; set; } = true;

    /// <summary>The key as it is stored: encrypted (see KeyLock). Jellyfin's API never hands it back.</summary>
    [JsonIgnore]
    public string LockedKey { get; set; } = string.Empty;

    /// <summary>The key itself, in memory only: not in the file, and never handed back, not even to an administrator.</summary>
    [JsonIgnore]
    [XmlIgnore]
    public string ApiKey { get; set; } = string.Empty;

    /// <summary>How the settings page sends a new key in. Always empty when read.</summary>
    [XmlIgnore]
    public string NewApiKey { get; set; } = string.Empty;

    [XmlIgnore]
    public bool HasApiKey => ApiKey.Length > 0;
}

public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    private readonly KeyLock _lock;

    public Plugin(IApplicationPaths paths, IXmlSerializer xml)
        : base(paths, xml)
    {
        _lock = new KeyLock(Path.Combine(paths.PluginConfigurationsPath, "Manubrium.Requests.lock"));
        Configuration.ApiKey = _lock.Open(Configuration.LockedKey);
        Instance = this;
    }

    public static Plugin? Instance { get; private set; }

    public override string Name => "Manubrium Requests";

    public override string Description => "Lets people ask for movies and shows in Manubrium. Seerr stays inside your network.";

    public override Guid Id => Guid.Parse("6f0c7c0e-3a0b-4a53-9d53-0d4f7b1f2c86");

    public override void UpdateConfiguration(BasePluginConfiguration configuration)
    {
        var next = Merge(Configuration, (PluginConfiguration)configuration);
        next.LockedKey = _lock.Close(next.ApiKey);
        Configuration = next;
        SaveConfiguration(Configuration);
        ConfigurationChanged?.Invoke(this, Configuration);
    }

    /// <summary>
    /// Works out what to store. The saved key belongs to the saved address: pointing the plugin somewhere
    /// else drops it, so nobody can have it sent to a machine of theirs by changing only the address.
    /// </summary>
    internal static PluginConfiguration Merge(PluginConfiguration old, PluginConfiguration next)
    {
        var url = SeerrAddress.Normalize(next.SeerrUrl);
        var key = (next.NewApiKey ?? string.Empty).Trim();
        if (key.Any(c => c is <= ' ' or > '~'))
        {
            throw new ArgumentException("That is not a valid API key.");
        }

        return new PluginConfiguration
        {
            SeerrUrl = url,
            AutoApprove = next.AutoApprove,
            WebButton = next.WebButton,
            ApiKey = key.Length > 0 ? key : url == old.SeerrUrl ? old.ApiKey : string.Empty,
        };
    }

    public IEnumerable<PluginPageInfo> GetPages() =>
        [new PluginPageInfo { Name = "ManubriumRequests", EmbeddedResourcePath = "Manubrium.Requests.config.html" }];
}

public class Services : IPluginServiceRegistrator
{
    public void RegisterServices(IServiceCollection services, IServerApplicationHost host)
    {
        services.AddSingleton<SeerrClient>();
        services.AddSingleton<RateLimit>();
        services.AddTransient<IStartupFilter, WebPage>();
    }
}
