using Coursework.Api.Domain;

namespace Coursework.Api.Contracts;

public record ProjectDto(
    Guid Id,
    string Name,
    string? Description,
    string OwnerName,
    int MemberCount,
    bool IsManager);

public record CreateProjectRequest(string Name, string? Description, string? Language);

public record MemberDto(Guid UserId, string UserName, string DisplayName, string Email, ProjectRole Role);

public record AddMemberRequest(string Email, ProjectRole Role);

public record ProjectDetailsDto(
    Guid Id,
    string Name,
    string? Description,
    string OwnerName,
    IReadOnlyList<MemberDto> Members);

public record AnalyticsDto(
    int Total,
    int Done,
    int Overdue,
    int CompletionPercent,
    IReadOnlyList<PriorityStatDto> ByPriority,
    IReadOnlyList<TagStatDto> ByTag);

public record PriorityStatDto(TaskPriority Priority, int Count);

public record TagStatDto(Guid TagId, string Name, string Color, int Count);
