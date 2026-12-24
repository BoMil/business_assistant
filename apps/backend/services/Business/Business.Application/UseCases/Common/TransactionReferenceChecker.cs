using Business.Application.Repositories;
using Shared.Domain.Errors;
using FluentResults;

namespace Business.Application.UseCases.Common;

/// <summary>
/// Shared by CreateTransaction and UpdateTransaction: the client and every line-item asset must belong to the caller's tenant,
/// and a removed (inactive) asset is rejected unless its id is in <c>existingAssetIds</c> — the assets the transaction already had
/// before an update, so old events keep their removed products and stay editable.
/// </summary>
internal static class TransactionReferenceChecker
{
    public static async Task<Result> EnsureOwnedAsync(
        IClientRepository clientRepository, IAssetRepository assetRepository,
        Guid tenantId, Guid? clientId, List<TransactionAssetInput> assets, IReadOnlyCollection<Guid> existingAssetIds,
        CancellationToken cancellationToken)
    {
        if (clientId is not null && await clientRepository.GetByIdAsync(clientId.Value, tenantId, cancellationToken) is null)
            return Result.Fail(new NotFoundError($"Client '{clientId}' not found."));

        foreach (var item in assets)
        {
            var asset = await assetRepository.GetByIdAsync(item.AssetId, tenantId, cancellationToken);
            if (asset is null)
                return Result.Fail(new NotFoundError($"Asset '{item.AssetId}' not found."));

            if (!asset.IsActive && !existingAssetIds.Contains(asset.Id))
                return Result.Fail(new NotFoundError($"Asset '{asset.Name}' has been removed."));
        }

        return Result.Ok();
    }
}
