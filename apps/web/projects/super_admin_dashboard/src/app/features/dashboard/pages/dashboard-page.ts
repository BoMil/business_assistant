import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, translateSignal } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { Chart } from 'shared/ui/chart';
import { LocalDatePipe, TenantAvatar } from 'shared/ui';
import { TenantsApi } from '../../../core/tenants/tenants.api';
import { tenantStats } from '../data/tenant-stats';

@Component({
  selector: 'app-dashboard-page',
  imports: [
    Chart,
    TranslocoPipe,
    MatButtonModule,
    MatIconModule,
    RouterLink,
    LocalDatePipe,
    TenantAvatar,
  ],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class DashboardPage {
  private readonly language = inject(LanguageService);
  private readonly rentalLabel = translateSignal('tenants.types.Rental');
  private readonly farmingLabel = translateSignal('tenants.types.Farming');
  private readonly createdLabel = translateSignal('dashboard.createdSeries');

  protected readonly tenants = inject(TenantsApi).listResource();
  protected readonly stats = computed(() =>
    this.tenants.hasValue() ? tenantStats(this.tenants.value()) : null,
  );

  protected readonly kpis = computed(() => {
    const stats = this.stats();
    return stats
      ? [
          { key: 'total', icon: 'domain', value: stats.total },
          { key: 'active', icon: 'check_circle', value: stats.active },
          { key: 'inactive', icon: 'block', value: stats.inactive },
          { key: 'users', icon: 'group', value: stats.users },
        ]
      : [];
  });

  protected readonly typeOptions = computed(() => {
    const byType = this.stats()?.byType ?? { Rental: 0, Farming: 0 };
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0 },
      series: [
        {
          type: 'pie',
          radius: ['55%', '78%'],
          center: ['50%', '45%'],
          label: { show: false },
          data: [
            { name: this.rentalLabel(), value: byType.Rental },
            { name: this.farmingLabel(), value: byType.Farming },
          ],
        },
      ],
    };
  });

  protected readonly perMonthOptions = computed(() => {
    const month = new Intl.DateTimeFormat(this.language.active(), {
      month: 'short',
      year: '2-digit',
    });
    const perMonth = this.stats()?.perMonth ?? [];
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 32, right: 16, top: 16, bottom: 32 },
      xAxis: { type: 'category', data: perMonth.map((m) => month.format(m.month)) },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        {
          name: this.createdLabel(),
          type: 'bar',
          barMaxWidth: 28,
          itemStyle: { borderRadius: [4, 4, 0, 0] },
          data: perMonth.map((m) => m.count),
        },
      ],
    };
  });
}
