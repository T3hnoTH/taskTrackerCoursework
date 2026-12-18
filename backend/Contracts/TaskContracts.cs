using Coursework.Api.Domain;

namespace Coursework.Api.Contracts;

public record TaskDto(
    Guid Id,
    Guid ColumnId,
    string Title,
    string? Description,
    TaskPriority Priority,
    DateTime? DueDate,
    Guid? AssigneeId,
    string? AssigneeName,
    double Position,
    DateTime CreatedAt,
    IReadOnlyList<TagDto> Tags);

public record CreateTaskRequest(
    Guid ColumnId,
    string Title,
    string? Description,
    TaskPriority Priority,
    DateTime? DueDate,
    Guid? AssigneeId);

public record UpdateTaskRequest(
    string Title,
    string? Description,
    TaskPriority Priority,
    DateTime? DueDate,
    Guid? AssigneeId);

public record MoveTaskRequest(Guid ColumnId, int TargetIndex);

public record ColumnDto(Guid Id, string Name, double Position, bool IsDone, IReadOnlyList<TaskDto> Tasks);

public record BoardDto(Guid ProjectId, IReadOnlyList<ColumnDto> Columns);

public record CreateColumnRequest(string Name, bool IsDone);

public record UpdateColumnRequest(string Name, bool IsDone);

public record MoveColumnRequest(int TargetIndex);

