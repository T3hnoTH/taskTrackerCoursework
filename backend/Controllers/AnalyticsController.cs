using Coursework.Api.Contracts;
using Coursework.Api.Data;
using Coursework.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Coursework.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/projects/{projectId:guid}/analytics")]
public class AnalyticsController(AppDbContext db, ProjectAccessService access) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<AnalyticsDto>> Get(Guid projectId)
    {
        if (!await access.CanAccessAsync(projectId, User))
        {
            return Forbid();
        }

        var tasks = await db.Tasks
            .AsNoTracking()
            .Where(t => t.Column.ProjectId == projectId)
            .Select(t => new { t.Id, IsDone = t.Column.IsDone, t.DueDate })
            .ToListAsync();

        var now = DateTime.UtcNow;
        var total = tasks.Count;
        var done = tasks.Count(t => t.IsDone);
        var overdue = tasks.Count(t => !t.IsDone && t.DueDate != null && t.DueDate < now);
        var completionPercent = total == 0 ? 0 : (int)Math.Round(done * 100.0 / total);

        var byPriority = await db.Tasks
            .AsNoTracking()
            .Where(t => t.Column.ProjectId == projectId)
            .GroupBy(t => t.Priority)
            .Select(g => new PriorityStatDto(g.Key, g.Count()))
            .ToListAsync();

        var byTag = await db.Tags
            .AsNoTracking()
            .Where(t => t.ProjectId == projectId)
            .OrderByDescending(t => t.TaskTags.Count)
            .ThenBy(t => t.Name)
            .Select(t => new TagStatDto(t.Id, t.Name, t.Color, t.TaskTags.Count))
            .ToListAsync();

        return Ok(new AnalyticsDto(total, done, overdue, completionPercent, byPriority, byTag));
    }
}
