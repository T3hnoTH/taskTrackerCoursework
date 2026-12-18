namespace Coursework.Api.Domain;

public class Project
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public string Name { get; set; } = null!;

    public string? Description { get; set; }

    public Guid OwnerId { get; set; }

    public AppUser Owner { get; set; } = null!;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<ProjectMember> Members { get; set; } = new List<ProjectMember>();

    public ICollection<BoardColumn> Columns { get; set; } = new List<BoardColumn>();

    public ICollection<Tag> Tags { get; set; } = new List<Tag>();
}
