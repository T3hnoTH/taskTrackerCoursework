using Microsoft.AspNetCore.Identity;

namespace Coursework.Api.Data;

public static class RoleSeeder
{
    public static readonly string[] DefaultRoles = { "Admin", "User" };

    public static async Task SeedAsync(IServiceProvider services)
    {
        var roles = services.GetRequiredService<RoleManager<IdentityRole<Guid>>>();

        foreach (var roleName in DefaultRoles)
        {
            if (!await roles.RoleExistsAsync(roleName))
            {
                await roles.CreateAsync(new IdentityRole<Guid>(roleName));
            }
        }
    }
}
