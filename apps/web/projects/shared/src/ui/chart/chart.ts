import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  input,
} from '@angular/core';
import type { EChartsCoreOption } from 'echarts/core';
import { NgxEchartsDirective, provideEchartsCore, ThemeOption } from 'ngx-echarts';
import { ThemeService } from '../theme/theme.service';

/**
 * ECharts through ngx-echarts. ECharts is loaded on first render (dynamic import of the modular build in `./echarts`), so
 * keep usages behind `@defer`.
 * Colors come from the design tokens and follow light/dark and the tenant brand.
 */
@Component({
  selector: 'lib-chart',
  imports: [NgxEchartsDirective],
  providers: [provideEchartsCore({ echarts: () => import('./echarts').then((m) => m.echarts) })],
  template: `<div
    echarts
    role="img"
    [attr.aria-label]="ariaLabel()"
    [options]="chartOptions()"
    [theme]="echartsTheme()"
    [style.height]="height()"
  ></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Chart {
  readonly options = input.required<EChartsCoreOption>();
  readonly height = input('var(--ba-chart-height)');
  /**
   * What the chart shows, for screen readers (translated by the caller). ECharts' own aria description is English-only,
   * so when given it replaces that description too (ECharts writes it on the same element).
   */
  readonly ariaLabel = input<string>();

  private readonly root = inject(DOCUMENT).documentElement;
  private readonly theme = inject(ThemeService);

  protected readonly chartOptions = computed<EChartsCoreOption>(() => {
    const description = this.ariaLabel();
    return {
      aria: { enabled: true, ...(description && { label: { description } }) },
      ...this.options(),
    };
  });

  protected readonly echartsTheme = computed<ThemeOption>(() => {
    this.theme.mode();
    this.theme.brand();
    const style = getComputedStyle(this.root);
    const token = (name: string) => style.getPropertyValue(`--ba-${name}`).trim();
    const axis = {
      axisLine: { lineStyle: { color: token('border') } },
      axisTick: { lineStyle: { color: token('border') } },
      axisLabel: { color: token('text-muted') },
      splitLine: { lineStyle: { color: token('border') } },
    };
    return {
      color: ['primary', 'accent', 'success', 'warning', 'error'].map(token),
      backgroundColor: 'transparent',
      textStyle: { color: token('text'), fontFamily: token('font') },
      legend: { textStyle: { color: token('text-muted') } },
      tooltip: {
        backgroundColor: token('surface'),
        borderColor: token('border'),
        textStyle: { color: token('text') },
      },
      categoryAxis: axis,
      valueAxis: axis,
      timeAxis: axis,
    };
  });
}
