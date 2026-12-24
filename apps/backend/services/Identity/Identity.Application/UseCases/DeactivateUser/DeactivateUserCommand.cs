using FluentResults;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.DeactivateUser;

public record DeactivateUserCommand(Guid TenantId, Guid CallerId, Guid UserId) : ICommand<Result>;
