using FluentResults;
using Identity.Application.Repositories;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.DeactivateTenant;

internal sealed class DeactivateTenantCommandHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<DeactivateTenantCommand, Result>
{
    public async Task<Result> Handle(DeactivateTenantCommand request, CancellationToken cancellationToken)
    {
        var tenant = await unitOfWork.Tenants.GetByIdAsync(request.Id, cancellationToken);
        if (tenant is null)
            return Result.Fail(new NotFoundError($"Tenant '{request.Id}' not found."));

        tenant.Deactivate();
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok();
    }
}
