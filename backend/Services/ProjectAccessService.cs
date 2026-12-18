using System.Security.Claims;
using Coursework.Api.Data;
using Coursework.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace Coursework.Api.Services;

public class ProjectAccessService(AppDbContext db)
{
    public Task<ProjectMember?> GetMembershipAsync(Guid projectId, Guid userId, CancellationToken ct = default) =>
        db.ProjectMembers
          .AsNoTracking()
          .FirstOrDefaultAsync(m => m.ProjectId == projectId && m.UserId == userId, ct);

    public async Task<bool> CanAccessAsync(Guid projectId, ClaimsPrincipal user, CancellationToken ct = default)
    {
        if (user.IsAdmin())
        {
            return true;
        }

        return await GetMembershipAsync(projectId, user.GetUserId(), ct) is not null;
    }

    public async Task<bool> CanManageAsync(Guid projectId, ClaimsPrincipal user, CancellationToken ct = default)
    {
        if (user.IsAdmin())
        {
            return true;
        }

        var membership = await GetMembershipAsync(projectId, user.GetUserId(), ct);
        return membership?.Role == ProjectRole.Manager;
    }

    public async Task<bool> IsParticipantAsync(Guid projectId, Guid userId, CancellationToken ct = default) =>
        await GetMembershipAsync(projectId, userId, ct) is not null;

    public Task<Guid?> GetProjectIdByTaskAsync(Guid taskId, CancellationToken ct = default) =>
        db.Tasks
          .AsNoTracking()
          .Where(t => t.Id == taskId)
          .Select(t => (Guid?)t.Column.ProjectId)
          .FirstOrDefaultAsync(ct);

    public Task<Guid?> GetProjectIdByColumnAsync(Guid columnId, CancellationToken ct = default) =>
        db.BoardColumns
          .AsNoTracking()
          .Where(c => c.Id == columnId)
          .Select(c => (Guid?)c.ProjectId)
          .FirstOrDefaultAsync(ct);
}
