namespace Coursework.Api.Contracts;

public record TagDto(Guid Id, string Name, string Color);

public record CreateTagRequest(string Name, string Color);

public record SetTaskTagsRequest(IReadOnlyList<Guid> TagIds);

