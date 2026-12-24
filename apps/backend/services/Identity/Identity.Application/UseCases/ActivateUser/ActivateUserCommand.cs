using FluentResults;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.ActivateUser;

public record ActivateUserCommand(Guid TenantId, Guid CallerId, Guid UserId) : ICommand<Result>;
