namespace Manubrium.Requests;

/// <summary>Counts what each person did in the current minute.</summary>
public class RateLimit
{
    private readonly Dictionary<(Guid User, string Kind), int> _counts = [];
    private long _minute;

    public bool Allow(Guid user, string kind, int perMinute) => Allow(user, kind, perMinute, Environment.TickCount64 / 60_000);

    internal bool Allow(Guid user, string kind, int perMinute, long minute)
    {
        lock (_counts)
        {
            if (minute != _minute)
            {
                _minute = minute;
                _counts.Clear();
            }

            var n = _counts.GetValueOrDefault((user, kind));
            if (n >= perMinute)
            {
                return false;
            }

            _counts[(user, kind)] = n + 1;
            return true;
        }
    }
}
