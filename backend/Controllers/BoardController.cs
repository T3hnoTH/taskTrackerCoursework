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
[Route("api/projects/{projectId:guid}/board")]
public class BoardController(AppDbContext db, ProjectAccessService access) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<BoardDto>> GetBoard(Guid projectId)
    {
        if (!await access.CanAccessAsync(projectId, User))
        {
            return Forbid();
        }

        var columns = await db.BoardColumns
            .AsNoTracking()
            .Where(c => c.ProjectId == projectId)
            .OrderBy(c => c.Position)
            .ToListAsync();

        var tasks = await db.Tasks
            .AsNoTracking()
            .Where(t => t.Column.ProjectId == projectId)
            .OrderBy(t => t.Position)
            .Select(t => new
            {
                t.Id,
                t.ColumnId,
                t.Title,
                t.Description,
                t.Priority,
                t.DueDate,
                t.AssigneeId,
                AssigneeName = t.Assignee != null ? (t.Assignee.DisplayName ?? t.Assignee.UserName) : null,
                t.Position,
                t.CreatedAt
            })
            .ToListAsync();

        var taskTags = await db.TaskTags
            .AsNoTracking()
            .Where(link => link.Task.Column.ProjectId == projectId)
            .Select(link => new
            {
                link.TaskId,
                link.Tag.Id,
                link.Tag.Name,
                link.Tag.Color
            })
            .ToListAsync();

        var board = columns
            .Select(column => new ColumnDto(
                column.Id,
                column.Name,
                column.Position,
                column.IsDone,
                tasks
                    .Where(t => t.ColumnId == column.Id)
                    .Select(t => new TaskDto(
                        t.Id,
                        t.ColumnId,
                        t.Title,
                        t.Description,
                        t.Priority,
                        t.DueDate,
                        t.AssigneeId,
                        t.AssigneeName,
                        t.Position,
                        t.CreatedAt,
                        taskTags
                            .Where(tag => tag.TaskId == t.Id)
                            .Select(tag => new TagDto(tag.Id, tag.Name, tag.Color))
                            .ToList()))
                    .ToList()))
            .ToList();

        return Ok(new BoardDto(projectId, board));
    }

    [HttpPost("columns")]
    public async Task<ActionResult<ColumnDto>> CreateColumn(Guid projectId, CreateColumnRequest request)
    {
        if (!await access.CanManageAsync(projectId, User))
        {
            return Forbid();
        }

        var maxPosition = await db.BoardColumns
            .Where(c => c.ProjectId == projectId)
            .MaxAsync(c => (double?)c.Position) ?? 0;

        if (request.IsDone)
        {
            await ResetDoneColumnsAsync(projectId);
        }

        var column = new BoardColumn
        {
            ProjectId = projectId,
            Name = request.Name.Trim(),
            Position = maxPosition + 1,
            IsDone = request.IsDone
        };

        db.BoardColumns.Add(column);
        await db.SaveChangesAsync();

        return Ok(new ColumnDto(column.Id, column.Name, column.Position, column.IsDone, new List<TaskDto>()));
    }

    [HttpPatch("columns/{columnId:guid}")]
    public async Task<IActionResult> UpdateColumn(Guid projectId, Guid columnId, UpdateColumnRequest request)
    {
        if (!await access.CanManageAsync(projectId, User))
        {
            return Forbid();
        }

        var column = await db.BoardColumns.FirstOrDefaultAsync(c => c.Id == columnId && c.ProjectId == projectId);
        if (column is null)
        {
            return NotFound();
        }

        column.Name = request.Name.Trim();

        if (request.IsDone && !column.IsDone)
        {
            await ResetDoneColumnsAsync(projectId, column.Id);
        }

        column.IsDone = request.IsDone;
        await db.SaveChangesAsync();

        return NoContent();
    }

    [HttpDelete("columns/{columnId:guid}")]
    public async Task<IActionResult> DeleteColumn(Guid projectId, Guid columnId)
    {
        if (!await access.CanManageAsync(projectId, User))
        {
            return Forbid();
        }

        var column = await db.BoardColumns
            .Include(c => c.Tasks)
            .FirstOrDefaultAsync(c => c.Id == columnId && c.ProjectId == projectId);
        if (column is null)
        {
            return NotFound();
        }

        if (column.Tasks.Count > 0)
        {
            return BadRequest(new { message = "Нельзя удалить колонку, в которой есть задачи." });
        }

        db.BoardColumns.Remove(column);
        await db.SaveChangesAsync();

        return NoContent();
    }

    [HttpPatch("columns/{columnId:guid}/move")]
    public async Task<ActionResult<object>> MoveColumn(Guid projectId, Guid columnId, MoveColumnRequest request)
    {
        if (!await access.CanManageAsync(projectId, User))
        {
            return Forbid();
        }

        var column = await db.BoardColumns.FirstOrDefaultAsync(c => c.Id == columnId && c.ProjectId == projectId);
        if (column is null)
        {
            return NotFound();
        }

        var siblingPositions = await db.BoardColumns
            .Where(c => c.ProjectId == projectId && c.Id != columnId)
            .OrderBy(c => c.Position)
            .Select(c => c.Position)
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

        column.Position = newPosition;
        await db.SaveChangesAsync();

        return Ok(new { id = column.Id, position = column.Position });
    }

    private async Task ResetDoneColumnsAsync(Guid projectId, Guid? excludeColumnId = null)
    {
        var doneColumns = await db.BoardColumns
            .Where(c => c.ProjectId == projectId && c.IsDone && (excludeColumnId == null || c.Id != excludeColumnId))
            .ToListAsync();

        foreach (var doneColumn in doneColumns)
        {
            doneColumn.IsDone = false;
        }
    }
}
