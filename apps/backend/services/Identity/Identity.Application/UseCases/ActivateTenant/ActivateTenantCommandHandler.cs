using FluentResults;
using Identity.Application.Repositories;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.ActivateTenant;

internal sealed class ActivateTenantCommandHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<ActivateTenantCommand, Result>
{
    public async Task<Result> Handle(ActivateTenantCommand request, CancellationToken cancellationToken)
    {
        var tenant = await unitOfWork.Tenants.GetByIdAsync(request.Id, cancellationToken);
        if (tenant is null)
            return Result.Fail(new NotFoundError($"Tenant '{request.Id}' not found."));

        tenant.Activate();
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok();
    }
}
