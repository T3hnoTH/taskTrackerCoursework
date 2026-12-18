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
[Route("api")]
public class TagsController(AppDbContext db, ProjectAccessService access) : ControllerBase
{
    [HttpGet("projects/{projectId:guid}/tags")]
    public async Task<ActionResult<IReadOnlyList<TagDto>>> GetForProject(Guid projectId)
    {
        if (!await access.CanAccessAsync(projectId, User))
        {
            return Forbid();
        }

        var tags = await db.Tags
            .AsNoTracking()
            .Where(t => t.ProjectId == projectId)
            .OrderBy(t => t.Name)
            .Select(t => new TagDto(t.Id, t.Name, t.Color))
            .ToListAsync();

        return Ok(tags);
    }

    [HttpPost("projects/{projectId:guid}/tags")]
    public async Task<ActionResult<TagDto>> Create(Guid projectId, CreateTagRequest request)
    {
        if (!await access.CanManageAsync(projectId, User))
        {
            return Forbid();
        }

        var name = request.Name?.Trim() ?? string.Empty;
        if (name.Length == 0)
        {
            return BadRequest(new { message = "Название тега обязательно." });
        }

        if (await db.Tags.AnyAsync(t => t.ProjectId == projectId && t.Name == name))
        {
            return Conflict(new { message = "Тег с таким названием уже существует в проекте." });
        }

        var color = string.IsNullOrWhiteSpace(request.Color) ? "#38bdf8" : request.Color.Trim();

        var tag = new Tag
        {
            ProjectId = projectId,
            Name = name,
            Color = color
        };

        db.Tags.Add(tag);
        await db.SaveChangesAsync();

        return Ok(new TagDto(tag.Id, tag.Name, tag.Color));
    }

    [HttpDelete("tags/{tagId:guid}")]
    public async Task<IActionResult> Delete(Guid tagId)
    {
        var tag = await db.Tags.FirstOrDefaultAsync(t => t.Id == tagId);
        if (tag is null)
        {
            return NotFound();
        }

        if (!await access.CanManageAsync(tag.ProjectId, User))
        {
            return Forbid();
        }

        // Для TaskTags.TagId стоит ON DELETE NO ACTION, поэтому сначала снимаем связи.
        var links = await db.TaskTags.Where(link => link.TagId == tagId).ToListAsync();
        db.TaskTags.RemoveRange(links);
        db.Tags.Remove(tag);
        await db.SaveChangesAsync();

        return NoContent();
    }

    [HttpPut("tasks/{taskId:guid}/tags")]
    public async Task<ActionResult<IReadOnlyList<TagDto>>> SetTaskTags(Guid taskId, SetTaskTagsRequest request)
    {
        var projectId = await access.GetProjectIdByTaskAsync(taskId);
        if (projectId is null)
        {
            return NotFound();
        }

        if (!await access.CanAccessAsync(projectId.Value, User))
        {
            return Forbid();
        }

        var tagIds = request.TagIds?.Distinct().ToList() ?? new List<Guid>();

        var tags = await db.Tags
            .Where(t => t.ProjectId == projectId.Value && tagIds.Contains(t.Id))
            .ToListAsync();

        if (tags.Count != tagIds.Count)
        {
            return BadRequest(new { message = "Некоторые теги не принадлежат этому проекту." });
        }

        var existingLinks = await db.TaskTags.Where(link => link.TaskId == taskId).ToListAsync();
        db.TaskTags.RemoveRange(existingLinks);
        db.TaskTags.AddRange(tagIds.Select(tagId => new TaskTag { TaskId = taskId, TagId = tagId }));

        await db.SaveChangesAsync();

        return Ok(tags.Select(t => new TagDto(t.Id, t.Name, t.Color)).ToList());
    }
}
