namespace Coursework.Api.Domain;

public class Tag
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid ProjectId { get; set; }

    public Project Project { get; set; } = null!;

    public string Name { get; set; } = null!;

    public string Color { get; set; } = "#64748b";

    public ICollection<TaskTag> TaskTags { get; set; } = new List<TaskTag>();
}
