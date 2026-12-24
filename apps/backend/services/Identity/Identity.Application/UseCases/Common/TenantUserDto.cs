using Identity.Domain.Enums;

namespace Identity.Application.UseCases.Common;

public record TenantUserDto(
    Guid Id,
    string FirstName,
    string LastName,
    string Email,
    string PhoneNumber,
    UserRole Role,
    bool IsActive,
    DateTime CreatedAt,
    string? ImgUrl);
