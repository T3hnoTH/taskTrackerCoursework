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
[Route("api/projects")]
public class ProjectsController(AppDbContext db, ProjectAccessService access) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ProjectDto>>> GetMine()
    {
        var userId = User.GetUserId();
        var isAdmin = User.IsAdmin();

        var projects = await db.Projects
            .AsNoTracking()
            .Where(p => isAdmin || p.Members.Any(m => m.UserId == userId))
            .OrderBy(p => p.CreatedAt)
            .Select(p => new ProjectDto(
                p.Id,
                p.Name,
                p.Description,
                p.Owner.DisplayName ?? p.Owner.UserName!,
                p.Members.Count,
                isAdmin || p.Members.Any(m => m.UserId == userId && m.Role == ProjectRole.Manager)))
            .ToListAsync();

        return Ok(projects);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProjectDetailsDto>> GetById(Guid id)
    {
        if (!await access.CanAccessAsync(id, User))
        {
            return Forbid();
        }

        var project = await db.Projects
            .AsNoTracking()
            .Where(p => p.Id == id)
            .Select(p => new ProjectDetailsDto(
                p.Id,
                p.Name,
                p.Description,
                p.Owner.DisplayName ?? p.Owner.UserName!,
                p.Members
                    .OrderBy(m => m.Role)
                    .Select(m => new MemberDto(
                        m.UserId,
                        m.User.UserName!,
                        m.User.DisplayName ?? m.User.UserName!,
                        m.User.Email!,
                        m.Role))
                    .ToList()))
            .FirstOrDefaultAsync();

        return project is null ? NotFound() : Ok(project);
    }

    [HttpPost]
    public async Task<ActionResult<ProjectDto>> Create(CreateProjectRequest request)
    {
        var userId = User.GetUserId();

        var project = new Project
        {
            Name = request.Name.Trim(),
            Description = request.Description,
            OwnerId = userId
        };

        project.Members.Add(new ProjectMember
        {
            ProjectId = project.Id,
            UserId = userId,
            Role = ProjectRole.Manager
        });
 
        ProjectDefaults.AddDefaultColumns(project, request.Language);

        db.Projects.Add(project);
        await db.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = project.Id },
            new ProjectDto(project.Id, project.Name, project.Description, User.Identity?.Name ?? string.Empty, 1, true));
    }

    [HttpPost("{id:guid}/members")]
    public async Task<ActionResult<MemberDto>> AddMember(Guid id, AddMemberRequest request)
    {
        if (!await access.CanManageAsync(id, User))
        {
            return Forbid();
        }

        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == request.Email || u.UserName == request.Email);
        if (user is null)
        {
            return NotFound(new { message = "Пользователь с таким email не найден." });
        }

        if (await db.ProjectMembers.AnyAsync(m => m.ProjectId == id && m.UserId == user.Id))
        {
            return Conflict(new { message = "Пользователь уже участвует в проекте." });
        }

        var member = new ProjectMember
        {
            ProjectId = id,
            UserId = user.Id,
            Role = request.Role
        };

        db.ProjectMembers.Add(member);
        await db.SaveChangesAsync();

        return Ok(new MemberDto(
            user.Id,
            user.UserName ?? string.Empty,
            user.DisplayName ?? user.UserName ?? string.Empty,
            user.Email ?? string.Empty,
            member.Role));
    }

    [HttpDelete("{id:guid}/members/{memberId:guid}")]
    public async Task<IActionResult> RemoveMember(Guid id, Guid memberId)
    {
        if (!await access.CanManageAsync(id, User))
        {
            return Forbid();
        }

        var project = await db.Projects.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (project.OwnerId == memberId)
        {
            return BadRequest(new { message = "Нельзя удалить владельца проекта." });
        }

        var member = await db.ProjectMembers.FirstOrDefaultAsync(m => m.ProjectId == id && m.UserId == memberId);
        if (member is null)
        {
            return NotFound();
        }

        db.ProjectMembers.Remove(member);
        await db.SaveChangesAsync();

        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        if (!await access.CanManageAsync(id, User))
        {
            return Forbid();
        }

        var project = await db.Projects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        var taskIds = await db.Tasks
            .Where(t => t.Column.ProjectId == id)
            .Select(t => t.Id)
            .ToListAsync();

        var taskTags = await db.TaskTags
            .Where(link => taskIds.Contains(link.TaskId))
            .ToListAsync();

        db.TaskTags.RemoveRange(taskTags);

        var tags = await db.Tags.Where(t => t.ProjectId == id).ToListAsync();
        db.Tags.RemoveRange(tags);

        db.Projects.Remove(project);
        await db.SaveChangesAsync();

        return NoContent();
    }
}
