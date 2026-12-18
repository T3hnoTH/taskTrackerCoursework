using Coursework.Api.Contracts;
using Coursework.Api.Data;
using Coursework.Api.Domain;
using Coursework.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Coursework.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/tasks")]
public class TasksController(AppDbContext db, ProjectAccessService access) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<TaskDto>> Create(CreateTaskRequest request)
    {
        var userId = User.GetUserId();
        var projectId = await access.GetProjectIdByColumnAsync(request.ColumnId);

        if (projectId is null)
        {
            return NotFound(new { message = "Колонка не найдена." });
        }

        if (!await access.CanAccessAsync(projectId.Value, User))
        {
            return Forbid();
        }

        if (request.AssigneeId is not null && !await access.IsParticipantAsync(projectId.Value, request.AssigneeId.Value))
        {
            return BadRequest(new { message = "Исполнитель должен быть участником проекта." });
        }

        var maxPosition = await db.Tasks
            .Where(t => t.ColumnId == request.ColumnId)
            .MaxAsync(t => (double?)t.Position) ?? 0;

        var task = new TaskItem
        {
            ColumnId = request.ColumnId,
            Title = request.Title.Trim(),
            Description = request.Description,
            Priority = request.Priority,
            DueDate = request.DueDate,
            AssigneeId = request.AssigneeId,
            CreatedById = userId,
            Position = maxPosition + 1
        };

        db.Tasks.Add(task);
        await db.SaveChangesAsync();

        return Ok(await ToDtoAsync(task));
    }

    [HttpPatch("{id:guid}")]
    public async Task<ActionResult<TaskDto>> Update(Guid id, UpdateTaskRequest request)
    {
        var task = await db.Tasks.FirstOrDefaultAsync(t => t.Id == id);
        if (task is null)
        {
            return NotFound();
        }

        var projectId = await access.GetProjectIdByColumnAsync(task.ColumnId);
        if (projectId is null || !await access.CanAccessAsync(projectId.Value, User))
        {
            return Forbid();
        }

        if (request.AssigneeId is not null && !await access.IsParticipantAsync(projectId.Value, request.AssigneeId.Value))
        {
            return BadRequest(new { message = "Исполнитель должен быть участником проекта." });
        }

        task.Title = request.Title.Trim();
        task.Description = request.Description;
        task.Priority = request.Priority;
        task.DueDate = request.DueDate;
        task.AssigneeId = request.AssigneeId;
        task.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return Ok(await ToDtoAsync(task));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var task = await db.Tasks.FirstOrDefaultAsync(t => t.Id == id);
        if (task is null)
        {
            return NotFound();
        }

        var projectId = await access.GetProjectIdByColumnAsync(task.ColumnId);
        if (projectId is null || !await access.CanAccessAsync(projectId.Value, User))
        {
            return Forbid();
        }

        db.Tasks.Remove(task);
        await db.SaveChangesAsync();

        return NoContent();
    }

    [HttpPatch("{id:guid}/move")]
    public async Task<ActionResult<object>> Move(Guid id, MoveTaskRequest request)
    {
        var task = await db.Tasks.FirstOrDefaultAsync(t => t.Id == id);
        if (task is null)
        {
            return NotFound();
        }

        var projectId = await access.GetProjectIdByColumnAsync(task.ColumnId);
        if (projectId is null || !await access.CanAccessAsync(projectId.Value, User))
        {
            return Forbid();
        }

        var targetProjectId = await access.GetProjectIdByColumnAsync(request.ColumnId);
        if (targetProjectId != projectId)
        {
            return BadRequest(new { message = "Нельзя переместить задачу в колонку другого проекта." });
        }

        var siblingPositions = await db.Tasks
            .Where(t => t.ColumnId == request.ColumnId && t.Id != task.Id)
            .OrderBy(t => t.Position)
            .Select(t => t.Position)
            .ToListAsync();

        var index = Math.Clamp(request.TargetIndex, 0, siblingPositions.Count);

        double newPosition;
        if (siblingPositions.Count == 0)
        {
            newPosition = 1;
        }
        else if (index == 0)
        {
            newPosition = siblingPositions[0] - 1;
        }
        else if (index >= siblingPositions.Count)
        {
            newPosition = siblingPositions[^1] + 1;
        }
        else
        {
            newPosition = (siblingPositions[index - 1] + siblingPositions[index]) / 2;
        }

        task.ColumnId = request.ColumnId;
        task.Position = newPosition;
        task.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return Ok(new { id = task.Id, columnId = task.ColumnId, position = task.Position });
    }

    private async Task<TaskDto> ToDtoAsync(TaskItem task)
    {
        string? assigneeName = null;
        if (task.AssigneeId is not null)
        {
            assigneeName = await db.Users
                .Where(u => u.Id == task.AssigneeId)
                .Select(u => u.DisplayName ?? u.UserName)
                .FirstOrDefaultAsync();
        }

        var tags = await db.TaskTags
            .AsNoTracking()
            .Where(link => link.TaskId == task.Id)
            .Select(link => new TagDto(link.Tag.Id, link.Tag.Name, link.Tag.Color))
            .ToListAsync();

        return new TaskDto(
            task.Id,
            task.ColumnId,
            task.Title,
            task.Description,
            task.Priority,
            task.DueDate,
            task.AssigneeId,
            assigneeName,
            task.Position,
            task.CreatedAt,
            tags);
    }
}
