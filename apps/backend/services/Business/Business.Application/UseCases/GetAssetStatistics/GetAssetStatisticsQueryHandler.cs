using Business.Application.Repositories;
using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using FluentResults;
using MediatR;

namespace Business.Application.UseCases.GetAssetStatistics;

internal sealed class GetAssetStatisticsQueryHandler(IUnitOfWorkBusiness unitOfWork)
    : IRequestHandler<GetAssetStatisticsQuery, Result<AssetsStatisticsDto>>
{
    public async Task<Result<AssetsStatisticsDto>> Handle(GetAssetStatisticsQuery request, CancellationToken cancellationToken)
    {
        var types = request.Types.Select(t => Enum.Parse<TransactionType>(t, ignoreCase: true)).ToList();
        var rows = await unitOfWork.Transactions.GetAssetTotalsAsync(
            request.TenantId, StatisticsPeriod.ToUtc(request.From), StatisticsPeriod.ToUtc(request.To), types, cancellationToken);

        var assets = rows
            .OrderByDescending(r => r.Revenue)
            .Select(r => new AssetStatisticsDto(r.AssetId, r.Name, r.CategoryId, r.CategoryName, r.EventCount, r.Quantity, r.Revenue))
            .ToList();

        var categories = rows
            .GroupBy(r => r.CategoryId)
            .Select(g => new CategoryStatisticsDto(g.Key, g.First().CategoryName, g.Sum(r => r.Revenue), g.Sum(r => r.Quantity)))
            .OrderByDescending(c => c.Revenue)
            .ToList();

        return Result.Ok(new AssetsStatisticsDto(assets, categories));
    }
}
