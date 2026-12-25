using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;

namespace Manubrium.Requests;

/// <summary>
/// Encrypts the Seerr key for storage. On Windows the lock is tied to the account Jellyfin runs as, so the
/// files are no use to other accounts or on another machine. Elsewhere the folder is readable by that account only.
/// </summary>
internal sealed class KeyLock(string folder)
{
    private readonly Lazy<IDataProtector> _protector = new(() =>
    {
        var dir = Directory.CreateDirectory(folder);
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(folder, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }

        return DataProtectionProvider.Create(dir, b =>
        {
            if (OperatingSystem.IsWindows())
            {
                b.ProtectKeysWithDpapi();
            }
        }).CreateProtector("Seerr API key");
    });

    public string Close(string key) => key.Length == 0 ? string.Empty : _protector.Value.Protect(key);

    /// <summary>Empty if it can't be opened, for example after a move to another machine: the key is then asked for again.</summary>
    public string Open(string locked)
    {
        try
        {
            return string.IsNullOrEmpty(locked) ? string.Empty : _protector.Value.Unprotect(locked);
        }
        catch (Exception e) when (e is CryptographicException or IOException or UnauthorizedAccessException)
        {
            return string.Empty;
        }
    }
}
