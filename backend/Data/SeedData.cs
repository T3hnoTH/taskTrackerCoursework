using Microsoft.Extensions.Configuration;

namespace Coursework.Api.Data;

public static class SeedData
{
    public const string DemoPassword = "Passw0rd";

    public static async Task InitializeAsync(IServiceProvider services)
    {
        await RoleSeeder.SeedAsync(services);

        var configuration = services.GetRequiredService<IConfiguration>();
        if (!configuration.GetValue("Seed:DemoData", true))
        {
            return;
        }

        await DemoDataSeeder.SeedAsync(services);
    }
}
