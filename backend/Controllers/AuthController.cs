using Coursework.Api.Contracts;
using Coursework.Api.Domain;
using Coursework.Api.Extensions;
using Coursework.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Coursework.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(UserManager<AppUser> users, TokenService tokens) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var user = new AppUser
        {
            UserName = request.UserName?.Trim(),
            Email = request.Email?.Trim(),
            DisplayName = string.IsNullOrWhiteSpace(request.DisplayName) ? request.UserName : request.DisplayName
        };

        var result = await users.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            result.AddToModelState(ModelState);
            return ValidationProblem(ModelState);
        }

        await users.AddToRoleAsync(user, "User");
        var roles = await users.GetRolesAsync(user);

        return Ok(new AuthResponse(tokens.CreateToken(user, roles), ToDto(user)));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var login = request.Login?.Trim() ?? string.Empty;
        var user = login.Contains('@')
            ? await users.FindByEmailAsync(login)
            : await users.FindByNameAsync(login);

        if (user is null || !await users.CheckPasswordAsync(user, request.Password))
        {
            return Unauthorized(new { message = "Неверный логин или пароль." });
        }

        var roles = await users.GetRolesAsync(user);
        return Ok(new AuthResponse(tokens.CreateToken(user, roles), ToDto(user)));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await users.FindByIdAsync(User.GetUserId().ToString());
        return user is null ? NotFound() : Ok(ToDto(user));
    }

    [Authorize]
    [HttpPut("profile")]
    public async Task<ActionResult<UserDto>> UpdateProfile(UpdateProfileRequest request)
    {
        var user = await users.FindByIdAsync(User.GetUserId().ToString());
        if (user is null)
        {
            return NotFound();
        }

        var newUserName = request.UserName?.Trim();
        if (!string.IsNullOrEmpty(newUserName) && newUserName != user.UserName)
        {
            var setNameResult = await users.SetUserNameAsync(user, newUserName);
            if (!setNameResult.Succeeded)
            {
                setNameResult.AddToModelState(ModelState);
                return ValidationProblem(ModelState);
            }
        }

        if (request.DisplayName is not null)
        {
            user.DisplayName = string.IsNullOrWhiteSpace(request.DisplayName) ? null : request.DisplayName.Trim();
        }

        var updateResult = await users.UpdateAsync(user);
        if (!updateResult.Succeeded)
        {
            updateResult.AddToModelState(ModelState);
            return ValidationProblem(ModelState);
        }

        return Ok(ToDto(user));
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var user = await users.FindByIdAsync(User.GetUserId().ToString());
        if (user is null)
        {
            return NotFound();
        }

        var result = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            result.AddToModelState(ModelState);
            return ValidationProblem(ModelState);
        }

        return NoContent();
    }

    private static UserDto ToDto(AppUser user) =>
        new(user.Id, user.UserName ?? string.Empty, user.Email ?? string.Empty, user.DisplayName);
}
