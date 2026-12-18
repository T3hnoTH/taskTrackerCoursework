using Coursework.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Coursework.Api.Data;

public static class DemoDataSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        var db = services.GetRequiredService<AppDbContext>();

        if (!await db.Projects.AnyAsync())
        {
            await CreateDemoProjectAsync(services, db);
        }

        await EnsureDemoTagsAsync(db);
        await EnsureEnglishDemoDataAsync(db);
    }

    private static async Task CreateDemoProjectAsync(IServiceProvider services, AppDbContext db)
    {
        var users = services.GetRequiredService<UserManager<AppUser>>();

        var admin = await EnsureUserAsync(users, "admin", "admin@coursework.local", "Administrator");
        await EnsureRoleAsync(users, admin, "Admin");

        var manager = await EnsureUserAsync(users, "manager", "manager@coursework.local", "Project manager");
        await EnsureRoleAsync(users, manager, "User");

        var dev = await EnsureUserAsync(users, "dev", "dev@coursework.local", "Executor");
        await EnsureRoleAsync(users, dev, "User");

        var project = new Project
        {
            Name = "Course project - task tracker",
            Description = "Demo board: project - columns - tasks, members with roles.",
            OwnerId = admin.Id
        };

        project.Members.Add(new ProjectMember { ProjectId = project.Id, UserId = admin.Id, Role = ProjectRole.Manager });
        project.Members.Add(new ProjectMember { ProjectId = project.Id, UserId = manager.Id, Role = ProjectRole.Manager });
        project.Members.Add(new ProjectMember { ProjectId = project.Id, UserId = dev.Id, Role = ProjectRole.Executor });

        var todo = new BoardColumn { ProjectId = project.Id, Name = "To do", Position = 1 };
        var inProgress = new BoardColumn { ProjectId = project.Id, Name = "In progress", Position = 2 };
        var review = new BoardColumn { ProjectId = project.Id, Name = "In review", Position = 3 };
        var done = new BoardColumn { ProjectId = project.Id, Name = "Done", Position = 4, IsDone = true };

        todo.Tasks.Add(new TaskItem
        {
            ColumnId = todo.Id,
            Title = "Design the ER diagram",
            Description = "One-to-Many: Project - Columns - Tasks; Many-to-Many: Users and Projects.",
            Priority = TaskPriority.High,
            AssigneeId = dev.Id,
            CreatedById = admin.Id,
            Position = 1,
            DueDate = DateTime.UtcNow.Date.AddDays(1)
        });

        todo.Tasks.Add(new TaskItem
        {
            ColumnId = todo.Id,
            Title = "Set up JWT authentication",
            Description = "ASP.NET Identity + JWT, Admin/User roles and per-project roles.",
            Priority = TaskPriority.Urgent,
            AssigneeId = manager.Id,
            CreatedById = admin.Id,
            Position = 2,
            DueDate = DateTime.UtcNow.Date.AddDays(2)
        });

        inProgress.Tasks.Add(new TaskItem
        {
            ColumnId = inProgress.Id,
            Title = "Build the Kanban board",
            Description = "React + drag-and-drop, task order persisted on the server.",
            Priority = TaskPriority.High,
            AssigneeId = dev.Id,
            CreatedById = manager.Id,
            Position = 1
        });

        review.Tasks.Add(new TaskItem
        {
            ColumnId = review.Id,
            Title = "Verify per-project authorization",
            Description = "A user must not see tasks of a foreign project.",
            Priority = TaskPriority.Normal,
            AssigneeId = manager.Id,
            CreatedById = manager.Id,
            Position = 1
        });

        done.Tasks.Add(new TaskItem
        {
            ColumnId = done.Id,
            Title = "Prepare the solution structure",
            Description = "backend (ASP.NET Core) + frontend (React) in one solution.",
            Priority = TaskPriority.Low,
            CreatedById = admin.Id,
            Position = 1
        });

        project.Columns.Add(todo);
        project.Columns.Add(inProgress);
        project.Columns.Add(review);
        project.Columns.Add(done);

        db.Projects.Add(project);
        await db.SaveChangesAsync();
    }

    private static async Task<AppUser> EnsureUserAsync(
        UserManager<AppUser> users,
        string userName,
        string email,
        string displayName)
    {
        var existing = await users.FindByNameAsync(userName);
        if (existing is not null)
        {
            return existing;
        }

        var user = new AppUser
        {
            UserName = userName,
            Email = email,
            DisplayName = displayName,
            EmailConfirmed = true
        };

        var result = await users.CreateAsync(user, SeedData.DemoPassword);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(
                $"Не удалось создать пользователя '{userName}': " +
                string.Join("; ", result.Errors.Select(error => error.Description)));
        }

        return user;
    }

    private static async Task EnsureRoleAsync(UserManager<AppUser> users, AppUser user, string roleName)
    {
        if (!await users.IsInRoleAsync(user, roleName))
        {
            await users.AddToRoleAsync(user, roleName);
        }
    }

    private static async Task EnsureDemoTagsAsync(AppDbContext db)
    {
        var project = await db.Projects.OrderBy(p => p.CreatedAt).FirstOrDefaultAsync();
        if (project is null)
        {
            return;
        }

        if (!await db.Tags.AnyAsync(t => t.ProjectId == project.Id))
        {
            db.Tags.AddRange(
                new Tag { ProjectId = project.Id, Name = "backend", Color = "#38bdf8" },
                new Tag { ProjectId = project.Id, Name = "frontend", Color = "#34d399" },
                new Tag { ProjectId = project.Id, Name = "coursework", Color = "#fbbf24" });

            await db.SaveChangesAsync();
        }

        await LinkDemoTagsAsync(db, project.Id);
    }

    private static async Task LinkDemoTagsAsync(AppDbContext db, Guid projectId)
    {
        var tasks = await db.Tasks
            .Where(t => t.Column.ProjectId == projectId)
            .OrderBy(t => t.CreatedAt)
            .Take(5)
            .ToListAsync();

        if (tasks.Count == 0)
        {
            return;
        }

        var tags = await db.Tags.Where(t => t.ProjectId == projectId).ToListAsync();
        var existingLinks = await db.TaskTags
            .Where(link => link.Task.Column.ProjectId == projectId)
            .Select(link => new { link.TaskId, link.TagId })
            .ToListAsync();

        var plan = new[]
        {
            (Tag: "backend", TaskIndex: 0),
            (Tag: "coursework", TaskIndex: 0),
            (Tag: "frontend", TaskIndex: 1),
            (Tag: "backend", TaskIndex: 2),
            (Tag: "coursework", TaskIndex: 3),
            (Tag: "frontend", TaskIndex: 4)
        };

        foreach (var (tagName, taskIndex) in plan)
        {
            if (taskIndex >= tasks.Count)
            {
                continue;
            }

            var tag = tags.FirstOrDefault(item => item.Name == tagName);
            if (tag is null)
            {
                continue;
            }

            var taskId = tasks[taskIndex].Id;
            if (existingLinks.Any(link => link.TaskId == taskId && link.TagId == tag.Id))
            {
                continue;
            }

            db.TaskTags.Add(new TaskTag { TaskId = taskId, TagId = tag.Id });
        }

        await db.SaveChangesAsync();
    }

    private static async Task EnsureEnglishDemoDataAsync(AppDbContext db)
    {
        var userNames = new Dictionary<string, string>
        {
            ["admin"] = "Administrator",
            ["manager"] = "Project manager",
            ["dev"] = "Executor"
        };

        foreach (var (userName, displayName) in userNames)
        {
            var user = await db.Users.FirstOrDefaultAsync(u => u.UserName == userName);
            if (user is not null && user.DisplayName != displayName)
            {
                user.DisplayName = displayName;
            }
        }

        var project = await db.Projects.OrderBy(p => p.CreatedAt).FirstOrDefaultAsync();
        if (project is null)
        {
            await db.SaveChangesAsync();
            return;
        }

        project.Name = NormalizeDashes(project.Name);

        if (project.Name == "Курсовой проект - трекер задач")
        {
            project.Name = "Course project - task tracker";
            project.Description = "Demo board: project - columns - tasks, members with roles.";
        }

        var columnNames = new Dictionary<string, string>
        {
            ["Нужно сделать"] = "To do",
            ["В работе"] = "In progress",
            ["На проверке"] = "In review",
            ["Готово"] = "Done"
        };

        foreach (var column in await db.BoardColumns.Where(c => c.ProjectId == project.Id).ToListAsync())
        {
            if (columnNames.TryGetValue(column.Name, out var englishName))
            {
                column.Name = englishName;
            }
        }

        var taskTranslations = new Dictionary<string, (string Title, string Description)>
        {
            ["Спроектировать ER-диаграмму"] = ("Design the ER diagram", "One-to-Many: Project - Columns - Tasks; Many-to-Many: Users and Projects."),
            ["Настроить JWT-аутентификацию"] = ("Set up JWT authentication", "ASP.NET Identity + JWT, Admin/User roles and per-project roles."),
            ["Сверстать канбан-доску"] = ("Build the Kanban board", "React + drag-and-drop, task order persisted on the server."),
            ["Проверить авторизацию по проектам"] = ("Verify per-project authorization", "A user must not see tasks of a foreign project."),
            ["Подготовить структуру решения"] = ("Prepare the solution structure", "backend (ASP.NET Core) + frontend (React) in one solution.")
        };

        foreach (var task in await db.Tasks.Where(t => t.Column.ProjectId == project.Id).ToListAsync())
        {
            if (taskTranslations.TryGetValue(task.Title, out var translation))
            {
                task.Title = translation.Title;
                task.Description = translation.Description;
            }
        }

        var legacyTag = await db.Tags.FirstOrDefaultAsync(t => t.Name == "курсовая");
        if (legacyTag is not null)
        {
            legacyTag.Name = "coursework";
        }

        await db.SaveChangesAsync();

        await LinkDemoTagsAsync(db, project.Id);
    }

    private static string NormalizeDashes(string value) =>
        value.Replace('\u2014', '-').Replace('\u2013', '-');
}
