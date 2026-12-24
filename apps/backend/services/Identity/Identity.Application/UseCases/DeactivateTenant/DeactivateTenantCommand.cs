using FluentResults;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.DeactivateTenant;

public record DeactivateTenantCommand(Guid Id) : ICommand<Result>;
