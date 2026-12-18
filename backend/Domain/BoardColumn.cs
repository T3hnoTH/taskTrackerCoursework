namespace Coursework.Api.Domain;

public class BoardColumn
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid ProjectId { get; set; }

    public Project Project { get; set; } = null!;

    public string Name { get; set; } = null!;

    public double Position { get; set; }

    public bool IsDone { get; set; }

    public ICollection<TaskItem> Tasks { get; set; } = new List<TaskItem>();
}
