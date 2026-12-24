using Identity.Domain.Enums;

namespace Identity.Presentation.Endpoints.Users;

/// <summary>JSON body for PUT /users/{id}/role.</summary>
public record ChangeUserRoleRequest(UserRole Role);
