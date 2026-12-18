namespace Coursework.Api.Contracts;

public record RegisterRequest(string UserName, string Email, string Password, string? DisplayName);

public record LoginRequest(string Login, string Password);

public record UserDto(Guid Id, string UserName, string Email, string? DisplayName);

public record AuthResponse(string Token, UserDto User);

public record UpdateProfileRequest(string UserName, string? DisplayName);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
