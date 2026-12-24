import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatAutocompleteHarness } from '@angular/material/autocomplete/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Location } from './location';
import { LocationField } from './location-field';
import { GoogleMaps, Maps, MAPS_LOADER, PlaceSuggestion } from './maps';

@Component({
  imports: [LocationField],
  template: `<app-location-field label="events.fields.location" [(value)]="value" />`,
})
class Host {
  readonly value = signal<Location | null>(null);
}

const belgrade: Location = {
  address: 'Кнез Михаилова 1, Београд',
  latitude: 44.81,
  longitude: 20.46,
};
const noviSad: Location = { address: 'Змај Јовина 1, Нови Сад', latitude: 45.25, longitude: 19.84 };

const suggestionFor = (location: Location): PlaceSuggestion => ({
  text: location.address,
  resolve: () => Promise.resolve(location),
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Past the field's 300 ms search debounce. */
const debounce = () => new Promise((resolve) => setTimeout(resolve, 350));

const translations = {
  sr: {
    location: {
      unavailable: 'Мапа није подешена',
      failed: 'Претрага не ради',
      pickSuggestion: 'Изаберите адресу',
    },
  },
};

function configure(providers: unknown[]) {
  return TestBed.configureTestingModule({
    imports: [
      Host,
      TranslocoTestingModule.forRoot({
        langs: translations,
        translocoConfig: { availableLangs: ['sr'], defaultLang: 'sr' },
        preloadLangs: true,
      }),
    ],
    providers: providers as never[],
  }).compileComponents();
}

describe('LocationField', () => {
  let maps: Maps;
  let fixture: ComponentFixture<Host>;
  let el: HTMLElement;

  async function render(loaded: Maps | null, initial: Location | null = null) {
    await configure([
      {
        provide: GoogleMaps,
        useValue: { load: () => Promise.resolve(loaded), authFailed: signal(false) },
      },
    ]);
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.value.set(initial);
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
    return TestbedHarnessEnvironment.loader(fixture);
  }

  const input = () => el.querySelector('input') as HTMLInputElement;
  /** The options shown when the field is focused again (none when the panel stays closed). */
  async function optionTexts(autocomplete: MatAutocompleteHarness): Promise<string[]> {
    await autocomplete.blur();
    await autocomplete.focus();
    await fixture.whenStable();
    return (await autocomplete.isOpen())
      ? Promise.all((await autocomplete.getOptions()).map((o) => o.getText()))
      : [];
  }
  const value = () => fixture.componentInstance.value();

  beforeEach(() => {
    maps = {
      suggest: vi.fn().mockResolvedValue([suggestionFor(belgrade)]),
      showMap: vi.fn(),
      endSession: vi.fn(),
    };
  });

  it('without Maps shows the current address read-only with the hint, and keeps the value', async () => {
    await render(null, belgrade);
    expect(input()).toBeNull();
    expect(el.textContent).toContain(belgrade.address);
    expect(el.textContent).toContain('Мапа није подешена');
    expect(value()).toEqual(belgrade);
  });

  it('picks a suggestion as the location and shows the map; editing the text or clearing empties it', async () => {
    const loader = await render(maps);
    const autocomplete = await loader.getHarness(MatAutocompleteHarness);

    await autocomplete.enterText('Кнез');
    await debounce();
    expect(maps.suggest).toHaveBeenLastCalledWith('Кнез', 'sr');
    await autocomplete.selectOption({ text: belgrade.address });
    await fixture.whenStable();
    expect(value()).toEqual(belgrade);
    expect(input().value).toBe(belgrade.address);
    expect(maps.showMap).toHaveBeenCalledWith(el.querySelector('.map'), belgrade);

    await autocomplete.enterText(' 2');
    expect(value()).toBeNull();
    expect(el.textContent).toContain('Изаберите адресу');

    (el.querySelector('button[mat-icon-button]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(value()).toBeNull();
    expect(input().value).toBe('');
    expect(maps.endSession).toHaveBeenCalled();
  });

  it('shows a location set from outside, and empties the input when it is set to null from outside', async () => {
    await render(maps, belgrade);
    expect(input().value).toBe(belgrade.address);

    fixture.componentInstance.value.set(noviSad);
    await fixture.whenStable();
    expect(input().value).toBe(noviSad.address);

    fixture.componentInstance.value.set(null);
    await fixture.whenStable();
    expect(input().value).toBe('');
  });

  it('drops the response of an older query (only the latest one fills the list)', async () => {
    const first = deferred<PlaceSuggestion[]>();
    const second = deferred<PlaceSuggestion[]>();
    maps.suggest = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const loader = await render(maps);
    const autocomplete = await loader.getHarness(MatAutocompleteHarness);

    await autocomplete.enterText('Н');
    await debounce();
    await autocomplete.enterText('ови');
    await debounce();
    expect(maps.suggest).toHaveBeenCalledTimes(2);

    second.resolve([suggestionFor(noviSad)]);
    await fixture.whenStable();
    first.resolve([suggestionFor(belgrade)]);
    await fixture.whenStable();
    expect(await optionTexts(autocomplete)).toEqual([noviSad.address]);
  });

  it('a pick cancels an in-flight search, so it cannot refill the list', async () => {
    const later = deferred<PlaceSuggestion[]>();
    const loader = await render(maps);
    const autocomplete = await loader.getHarness(MatAutocompleteHarness);
    await autocomplete.enterText('Кнез');
    await debounce();
    maps.suggest = vi.fn().mockReturnValue(later.promise);
    await autocomplete.enterText(' М');
    await debounce();
    expect(maps.suggest).toHaveBeenCalledTimes(1);

    await autocomplete.selectOption({ text: belgrade.address });
    later.resolve([suggestionFor(noviSad)]);
    await fixture.whenStable();
    expect(value()).toEqual(belgrade);
    expect(await optionTexts(autocomplete)).toEqual([]);
  });

  it('drops a pick that resolves after the field was cleared', async () => {
    const coordinates = deferred<Location | null>();
    maps.suggest = vi
      .fn()
      .mockResolvedValue([{ text: belgrade.address, resolve: () => coordinates.promise }]);
    const loader = await render(maps);
    const autocomplete = await loader.getHarness(MatAutocompleteHarness);
    await autocomplete.enterText('Кнез');
    await debounce();
    await autocomplete.selectOption({ text: belgrade.address });

    (el.querySelector('button[mat-icon-button]') as HTMLButtonElement).click();
    coordinates.resolve(belgrade);
    await fixture.whenStable();
    expect(value()).toBeNull();
    expect(input().value).toBe('');
  });

  it('shows a hint when the search or the pick fails', async () => {
    maps.suggest = vi.fn().mockRejectedValueOnce(new Error('quota'));
    const loader = await render(maps);
    const autocomplete = await loader.getHarness(MatAutocompleteHarness);
    await autocomplete.enterText('Кнез');
    await debounce();
    await fixture.whenStable();
    expect(el.textContent).toContain('Претрага не ради');

    maps.suggest = vi
      .fn()
      .mockResolvedValue([
        { text: belgrade.address, resolve: () => Promise.reject(new Error('network')) },
      ]);
    await autocomplete.enterText(' М');
    await debounce();
    await fixture.whenStable();
    expect(el.textContent).not.toContain('Претрага не ради');
    await autocomplete.selectOption({ text: belgrade.address });
    await fixture.whenStable();
    expect(value()).toBeNull();
    expect(el.textContent).toContain('Претрага не ради');
  });

  it('ends the autocomplete session when it is destroyed', async () => {
    await render(maps);
    fixture.destroy();
    expect(maps.endSession).toHaveBeenCalled();
  });
});

describe('LocationField with the real GoogleMaps service', () => {
  it('switches to read-only when Google rejects the key (gm_authFailure)', async () => {
    await configure([
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: MAPS_LOADER,
        useValue: {
          setOptions: vi.fn(),
          importLibrary: vi.fn().mockResolvedValue({
            Map: function () {
              return { setCenter: vi.fn() };
            },
            AdvancedMarkerElement: function () {
              return {};
            },
          }),
        },
      },
    ]);
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.value.set(belgrade);
    await Promise.resolve();
    TestBed.inject(HttpTestingController).expectOne('maps-config.json').flush({ apiKey: 'key-1' });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('input')).not.toBeNull();

    (window as { gm_authFailure?: () => void }).gm_authFailure!();
    await fixture.whenStable();
    expect(el.querySelector('input')).toBeNull();
    expect(el.textContent).toContain('Мапа није подешена');
    expect(el.textContent).toContain(belgrade.address);
  });
});
