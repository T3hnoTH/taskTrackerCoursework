using Coursework.Api.Domain;

namespace Coursework.Api.Services;

public static class ProjectDefaults
{
    public static IReadOnlyList<string> ColumnNames(string? language) =>
        (language ?? "en").ToLowerInvariant() switch
        {
            "uk" => new[] { "Потрібно зробити", "У роботі", "Готово" },
            _ => new[] { "To do", "In progress", "Done" }
        };

    public static void AddDefaultColumns(Project project, string? language)
    {
        var names = ColumnNames(language);

        for (var index = 0; index < names.Count; index++)
        {
            project.Columns.Add(new BoardColumn
            {
                ProjectId = project.Id,
                Name = names[index],
                Position = index + 1,
                IsDone = index == names.Count - 1
            });
        }
    }
}
