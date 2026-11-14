using WeddingInvitation.Models;

namespace WeddingInvitation.Services;

// Isolated UI fixture: no invitation IDs, network access, or persistent storage.
public sealed class RsvpPreviewSession
{
	private Household household = new() { FamilyName = "Preview Household", ExpectedFamilyCount = 2 };
	public DateTimeOffset ClosesAt { get; } = DateTimeOffset.UtcNow.AddDays(7);

	private RsvpPreviewSession() { }

	public static RsvpPreviewSession? TryCreate(string environment, Uri uri)
	{
#if DEBUG
		if (string.Equals(environment, "Development", StringComparison.OrdinalIgnoreCase) &&
			uri.IsAbsoluteUri && uri.IsLoopback && (uri.Scheme == "http" || uri.Scheme == "https") &&
			uri.Query.TrimStart('?').Split('&').Contains("rsvpPreview=1", StringComparer.Ordinal))
			return new RsvpPreviewSession();
#endif
		return null;
	}

	public ApiResponse Load() => new()
	{
		Ok = true,
		ClosesAt = ClosesAt,
		Household = new Household
		{
			FamilyName = household.FamilyName,
			ExpectedFamilyCount = household.ExpectedFamilyCount,
			Status = household.Status,
			AttendingCount = household.AttendingCount
		}
	};

	public ApiResponse Save(string familyName, string status, int attendingCount)
	{
		household = new Household
		{
			FamilyName = familyName,
			ExpectedFamilyCount = household.ExpectedFamilyCount,
			Status = status,
			AttendingCount = status == "Accepted" ? attendingCount : 0
		};
		return Load();
	}
}
