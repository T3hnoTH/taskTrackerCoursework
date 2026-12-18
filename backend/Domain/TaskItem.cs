namespace Coursework.Api.Domain;

public class TaskItem
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public Guid ColumnId { get; set; }

    public BoardColumn Column { get; set; } = null!;

    public string Title { get; set; } = null!;

    public string? Description { get; set; }

    public TaskPriority Priority { get; set; } = TaskPriority.Normal;

    public DateTime? DueDate { get; set; }

    public Guid? AssigneeId { get; set; }

    public AppUser? Assignee { get; set; }

    public Guid CreatedById { get; set; }

    public AppUser CreatedBy { get; set; } = null!;

    /// <summary>Дробная позиция внутри колонки (вставка между соседями берёт середину).</summary>
    public double Position { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public ICollection<TaskTag> TaskTags { get; set; } = new List<TaskTag>();
}

