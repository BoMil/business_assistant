import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { of, Subject, switchMap, timer } from 'rxjs';
import { LanguageService } from 'shared/core';
import { Location } from './location';
import { GoogleMaps, Maps, PlaceSuggestion } from './maps';

/**
 * Address search with Google Places (New) autocomplete and a small map of the picked point, like mobile's location
 * field. `value` is the picked location or null; typing over a picked address clears it until a suggestion is picked.
 * Without a configured Maps key (or when Maps fails) it shows the current address read-only with a hint, and `value`
 * stays as it is.
 */
@Component({
  selector: 'app-location-field',
  imports: [
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
  ],
  template: `
    @switch (state()) {
      @case ('ready') {
        <mat-form-field appearance="outline" class="field">
          <mat-label>{{ label() | transloco }}</mat-label>
          <mat-icon matIconPrefix>place</mat-icon>
          <input
            matInput
            autocomplete="off"
            [matAutocomplete]="auto"
            [value]="text()"
            (input)="type($any($event.target).value)"
          />
          @if (text()) {
            <button
              matIconSuffix
              mat-icon-button
              type="button"
              [attr.aria-label]="'location.clear' | transloco"
              (click)="clear()"
            >
              <mat-icon>close</mat-icon>
            </button>
          }
          <mat-autocomplete
            #auto="matAutocomplete"
            [displayWith]="suggestionText"
            (optionSelected)="pick($event.option.value)"
          >
            @for (s of suggestions(); track s.text) {
              <mat-option [value]="s">{{ s.text }}</mat-option>
            }
          </mat-autocomplete>
          @if (failed()) {
            <mat-hint class="failed">{{ 'location.failed' | transloco }}</mat-hint>
          } @else if (text() && !value()) {
            <mat-hint>{{ 'location.pickSuggestion' | transloco }}</mat-hint>
          }
        </mat-form-field>
        @if (value()) {
          <div #map class="map"></div>
        }
      }
      @case ('unavailable') {
        <div class="readonly">
          <span class="label">{{ label() | transloco }}</span>
          @if (value(); as v) {
            <span>{{ v.address }}</span>
          }
          <span class="hint">{{ 'location.unavailable' | transloco }}</span>
        </div>
      }
      @default {
        <div class="ba-skeleton loading"></div>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .field {
      width: 100%;
    }
    .map {
      height: 220px;
      margin-bottom: var(--ba-space-3);
      border-radius: var(--ba-radius-md);
      overflow: hidden;
    }
    .readonly {
      display: flex;
      flex-direction: column;
      gap: var(--ba-space-1);
      margin-bottom: var(--ba-space-3);
    }
    .label,
    .hint {
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
    }
    .failed {
      color: var(--ba-error);
    }
    .loading {
      height: 56px;
      margin-bottom: var(--ba-space-3);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationField {
  /** Translation key of the label. */
  readonly label = input.required<string>();
  readonly value = model<Location | null>(null);

  private readonly googleMaps = inject(GoogleMaps);
  private readonly language = inject(LanguageService);
  private readonly maps = signal<Maps | null | undefined>(undefined);
  protected readonly state = computed(() => {
    const maps = this.maps();
    if (maps === undefined) return 'loading';
    return maps && !this.googleMaps.authFailed() ? 'ready' : 'unavailable';
  });
  protected readonly text = signal('');
  protected readonly suggestions = signal<PlaceSuggestion[]>([]);
  /** The last search or pick failed (network, quota); cleared by the next successful one. */
  protected readonly failed = signal(false);
  protected readonly suggestionText = (s: PlaceSuggestion | string | null) =>
    typeof s === 'string' ? s : (s?.text ?? '');

  private readonly mapElement = viewChild<ElementRef<HTMLElement>>('map');
  private readonly input = new Subject<string>();
  /** The value this field set itself last; any other incoming value comes from outside and replaces the text. */
  private emitted: Location | null | undefined;
  /** Bumped by every type/pick/clear, so a pick resolving after a newer action is dropped. */
  private pickSeq = 0;

  constructor() {
    void this.googleMaps.load(this.language.active()).then((maps) => this.maps.set(maps));
    // A value set from outside (edit, another edit page) shows its address, or empties the input.
    effect(() => {
      const value = this.value();
      if (value !== this.emitted) {
        this.emitted = value;
        untracked(() => this.text.set(value?.address ?? ''));
      }
    });
    inject(DestroyRef).onDestroy(() => this.maps()?.endSession());
    effect(() => {
      const element = this.mapElement()?.nativeElement;
      const value = this.value();
      const maps = this.maps();
      if (element && value && maps) maps.showMap(element, value);
    });
    // Each query waits 300 ms (debounce) and replaces the previous one, also an in-flight one (switchMap); an empty
    // query cancels at once.
    this.input
      .pipe(
        switchMap((q) =>
          q && this.maps() ? timer(300).pipe(switchMap(() => this.suggest(q))) : of([] as const),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((suggestions) => {
        this.failed.set(suggestions === null);
        this.suggestions.set(suggestions ? [...suggestions] : []);
      });
  }

  /** The suggestions, or null when the search failed. */
  private suggest(q: string): Promise<PlaceSuggestion[] | null> {
    return this.maps()!
      .suggest(q, this.language.active())
      .catch(() => null);
  }

  protected type(text: string): void {
    this.pickSeq++;
    this.text.set(text);
    if (this.value() && text !== this.value()!.address) this.emit(null);
    this.input.next(text.trim());
  }

  protected async pick(suggestion: PlaceSuggestion): Promise<void> {
    const n = ++this.pickSeq;
    // Drops a pending or in-flight search, so it cannot refill the list or start a new session.
    this.input.next('');
    this.text.set(suggestion.text);
    this.suggestions.set([]);
    let location: Location | null;
    try {
      location = await suggestion.resolve();
      this.failed.set(false);
    } catch {
      location = null;
      if (n === this.pickSeq) this.failed.set(true);
    }
    if (n === this.pickSeq) this.emit(location);
  }

  protected clear(): void {
    this.pickSeq++;
    this.input.next('');
    this.text.set('');
    this.suggestions.set([]);
    this.failed.set(false);
    this.maps()?.endSession();
    this.emit(null);
  }

  private emit(value: Location | null): void {
    this.emitted = value;
    this.value.set(value);
  }
}
