using FluentResults;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.ActivateTenant;

public record ActivateTenantCommand(Guid Id) : ICommand<Result>;
