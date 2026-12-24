import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { DateAdapter, ErrorStateMatcher, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map, Observable, startWith } from 'rxjs';
import {
  applyFieldErrors,
  LanguageService,
  problemMessage,
  ProblemMessage,
  toProblemDetails,
} from 'shared/core';
import { FieldErrorPipe, Notifier } from 'shared/ui';
import { notBlank } from '../../../core/forms/validators';
import { BusinessApi } from '../../../core/business/business.api';
import { filterClients } from '../../../core/business/clients';
import { LocationField } from '../../../core/location/location-field';
import { Location, locationOf } from '../../../core/location/location';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import {
  moneyFormat,
  Transaction,
  TRANSACTION_TYPES,
  TransactionType,
  transactionsNoun,
} from '../../../core/tenant/transactions';
import {
  atLeastOne,
  dateOrder,
  defaultPrice,
  defaultType,
  hasEnd,
  quantity,
  toRequest,
} from '../data/event-form';
import { TotalsBlock } from '../components/totals-block';
import { EventsApi } from '../data/events.api';
import { transactionTotals } from '../data/totals';

type AssetLine = FormGroup<{
  assetId: FormControl<string | null>;
  quantity: FormControl<number | null>;
  price: FormControl<number | null>;
}>;
type CostLine = FormGroup<{
  title: FormControl<string>;
  cost: FormControl<number | null>;
  isIncludedInTotalCost: FormControl<boolean>;
}>;

/** Puts the end inputs in the error state for the group's `dateOrder` too, so its `mat-error` shows. */
const endErrors: ErrorStateMatcher = {
  isErrorState: (control) =>
    !!control &&
    (control.invalid || !!control.parent?.hasError('dateOrder')) &&
    (control.touched || !!control.parent?.touched),
};

/**
 * Create (`/events/new`) or edit (`/events/:id/edit`) an event/transaction, with asset and cost lines and a live totals
 * preview. The type is chosen only on create, and only when the tenant has more than one. The location is optional;
 * without a configured Maps key the field keeps the current one unchanged.
 */
@Component({
  selector: 'app-event-form-page',
  imports: [
    ReactiveFormsModule,
    LocationField,
    TotalsBlock,
    MatButtonModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatTimepickerModule,
    MatTooltipModule,
    RouterLink,
    TranslocoPipe,
    FieldErrorPipe,
  ],
  templateUrl: './event-form-page.html',
  styleUrl: './event-form-page.scss',
  providers: [provideNativeDateAdapter()],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EventFormPage {
  private readonly api = inject(EventsApi);
  private readonly router = inject(Router);
  private readonly notifier = inject(Notifier);
  private readonly language = inject(LanguageService);
  private readonly tenant = inject(CurrentTenant).resource;
  private readonly fb = inject(NonNullableFormBuilder);

  /** Absent on create. */
  readonly id = input<string>();

  protected readonly existing = this.api.detailResource(() => this.id());
  private readonly business = inject(BusinessApi);
  protected readonly assets = this.business.assetsResource();
  private readonly clientsResource = this.business.clientsResource();
  private readonly tenantTypes = this.business.transactionTypesResource();

  protected readonly form = this.fb.group(
    {
      type: this.fb.control<TransactionType>('Rental'),
      title: ['', [notBlank, Validators.maxLength(200)]],
      description: ['', Validators.maxLength(1000)],
      fromDate: this.fb.control<Date | null>(null, Validators.required),
      fromTime: this.fb.control<Date | null>(null, Validators.required),
      toDate: this.fb.control<Date | null>(null, Validators.required),
      toTime: this.fb.control<Date | null>(null, Validators.required),
      clientId: this.fb.control<string | null>(null),
      assets: this.fb.array<AssetLine>([], atLeastOne),
      costs: this.fb.array<CostLine>([]),
    },
    { validators: dateOrder },
  );
  protected readonly endErrors = endErrors;
  protected readonly location = signal<Location | null>(null);
  protected readonly saving = signal(false);
  /** Why the last save failed (e.g. not enough stock), shown above the actions until the next save. */
  protected readonly saveError = signal<ProblemMessage | null>(null);

  private readonly value = toSignal(
    this.form.valueChanges.pipe(
      startWith(null),
      map(() => this.form.getRawValue()),
    ),
    { requireSync: true },
  );
  protected readonly withEnd = computed(() => hasEnd(this.value().type));

  private readonly defaultType = computed(() =>
    defaultType(
      this.tenant.hasValue() ? this.tenant.value().type : undefined,
      this.tenantTypes.hasValue() ? this.tenantTypes.value() : [],
    ),
  );
  /** The types offered on create: the tenant's types and the default one. */
  protected readonly typeOptions = computed(() => {
    const known = this.tenantTypes.hasValue() ? this.tenantTypes.value() : [];
    return TRANSACTION_TYPES.filter((t) => known.includes(t) || t === this.defaultType());
  });

  protected readonly clients = computed(() =>
    filterClients(
      this.clientsResource.hasValue() ? this.clientsResource.value() : [],
      undefined,
      this.language.active(),
    ),
  );
  /** The active products, plus those of the edited lines that were removed from the inventory since. */
  protected readonly assetOptions = computed(() => {
    const active = (this.assets.hasValue() ? this.assets.value() : []).map((a) => ({
      id: a.id,
      name: a.name,
    }));
    const removed = (this.existing.hasValue() ? this.existing.value().assets : [])
      .filter((line) => !active.some((a) => a.id === line.assetId))
      .map((line) => ({ id: line.assetId, name: line.assetName }));
    return [...active, ...removed];
  });
  protected readonly usedAssets = computed(
    () => new Set(this.value().assets.map((line) => line.assetId)),
  );
  protected readonly totals = computed(() => {
    const { assets, costs } = this.value();
    return transactionTotals(
      assets.map((a) => ({ quantity: a.quantity ?? 0, price: a.price ?? 0 })),
      costs.map((c) => ({ cost: c.cost ?? 0, isIncludedInTotalCost: c.isIncludedInTotalCost })),
    );
  });

  protected readonly noun = computed(() =>
    transactionsNoun(this.tenant.hasValue() ? this.tenant.value().type : undefined),
  );
  protected readonly money = computed(() =>
    moneyFormat(
      this.language.active(),
      this.tenant.hasValue() ? this.tenant.value().currency : null,
    ),
  );

  /** The id the form was last filled from; another `:id/edit` reuses the page, so it fills again. */
  private populatedId: string | null = null;

  constructor() {
    const adapter = inject(DateAdapter);
    effect(() => adapter.setLocale(this.language.active()));
    // Only types with an end have the end date and time.
    this.form.controls.type.valueChanges
      .pipe(startWith(this.form.controls.type.value))
      .subscribe((type) => {
        for (const control of [this.form.controls.toDate, this.form.controls.toTime]) {
          if (hasEnd(type)) {
            control.enable({ emitEvent: false });
          } else {
            control.setValue(null, { emitEvent: false });
            control.disable({ emitEvent: false });
          }
        }
        // On create, prices still as prefilled follow the type (rental vs sale price).
        if (!this.id()) {
          for (const line of this.form.controls.assets.controls) {
            if (line.controls.price.pristine) this.prefillPrice(line, type);
          }
        }
        this.form.updateValueAndValidity();
      });
    // A new one starts as the tenant's default type, until the user picks another.
    effect(() => {
      const type = this.defaultType();
      if (!this.id() && this.form.controls.type.pristine) this.form.controls.type.setValue(type);
    });
    effect(() => {
      const t = this.existing.hasValue() ? this.existing.value() : null;
      if (t && t.id === this.id() && t.id !== this.populatedId) {
        this.populatedId = t.id;
        this.populate(t);
      }
    });
  }

  protected addAsset(): void {
    this.form.controls.assets.push(this.assetLine(null, 1, null));
  }

  protected addCost(): void {
    this.form.controls.costs.push(this.costLine('', null, false));
  }

  /** Prefills the price of a newly picked product for the type. */
  protected pickAsset(line: AssetLine): void {
    this.prefillPrice(line, this.value().type);
  }

  /** Empty when the product has no price for the type, so `required` asks for one. Keeps the control pristine. */
  private prefillPrice(line: AssetLine, type: TransactionType): void {
    const asset = this.assets.value()?.find((a) => a.id === line.controls.assetId.value);
    if (asset) line.controls.price.setValue(defaultPrice(asset, type));
  }

  protected submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const id = this.id();
    const body = toRequest(value, this.location());
    this.saving.set(true);
    this.saveError.set(null);
    const request: Observable<string | void> = id
      ? this.api.update(id, body)
      : this.api.create({ ...body, type: value.type });
    request.subscribe({
      next: (created) => {
        this.notifier.success(`events.form.${id ? 'saved' : 'added'}.${this.noun()}`, {
          title: body.title,
        });
        void this.router.navigate(['/events', id ?? created]);
      },
      error: (error: unknown) => {
        // Shown once, in the box by the save button (e.g. not enough stock); field errors go on their controls.
        const problem = toProblemDetails(error);
        applyFieldErrors(problem, this.form.controls);
        this.saving.set(false);
        this.saveError.set(problemMessage(problem));
      },
    });
  }

  private populate(t: Transaction): void {
    const from = t.from ? new Date(t.from) : null;
    const to = t.to ? new Date(t.to) : null;
    this.location.set(locationOf(t));
    this.form.controls.type.setValue(t.type);
    this.form.controls.type.disable();
    this.form.patchValue({
      title: t.title,
      description: t.description ?? '',
      fromDate: from,
      fromTime: from,
      toDate: to,
      toTime: to,
      clientId: t.clientId,
    });
    const { assets, costs } = this.form.controls;
    assets.clear({ emitEvent: false });
    for (const a of t.assets)
      assets.push(this.assetLine(a.assetId, a.quantity, a.price), { emitEvent: false });
    costs.clear({ emitEvent: false });
    for (const c of t.costs)
      costs.push(this.costLine(c.title, c.cost, c.isIncludedInTotalCost), { emitEvent: false });
    this.form.updateValueAndValidity();
    // A fresh form for this id: no error or touched state left from the previous one.
    this.saveError.set(null);
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  private assetLine(assetId: string | null, qty: number | null, price: number | null): AssetLine {
    return this.fb.group({
      assetId: this.fb.control<string | null>(assetId, Validators.required),
      quantity: this.fb.control<number | null>(qty, [Validators.required, quantity]),
      price: this.fb.control<number | null>(price, [Validators.required, Validators.min(0)]),
    });
  }

  private costLine(title: string, cost: number | null, included: boolean): CostLine {
    return this.fb.group({
      title: [title, [notBlank, Validators.maxLength(200)]],
      cost: this.fb.control<number | null>(cost, [Validators.required, Validators.min(0)]),
      isIncludedInTotalCost: included,
    });
  }
}
