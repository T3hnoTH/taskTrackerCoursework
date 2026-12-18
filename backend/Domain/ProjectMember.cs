namespace Coursework.Api.Domain;

public class ProjectMember
{
    public Guid ProjectId { get; set; }

    public Project Project { get; set; } = null!;

    public Guid UserId { get; set; }

    public AppUser User { get; set; } = null!;

    public ProjectRole Role { get; set; } = ProjectRole.Executor;

    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
}
