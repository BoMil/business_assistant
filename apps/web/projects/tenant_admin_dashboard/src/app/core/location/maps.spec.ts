import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GoogleMaps, MAPS_LOADER } from './maps';

describe('GoogleMaps', () => {
  let loader: { setOptions: ReturnType<typeof vi.fn>; importLibrary: ReturnType<typeof vi.fn> };
  let backend: HttpTestingController;

  beforeEach(() => {
    loader = { setOptions: vi.fn(), importLibrary: vi.fn().mockResolvedValue({}) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MAPS_LOADER, useValue: loader },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  async function load(answer: (req: ReturnType<HttpTestingController['expectOne']>) => void) {
    const result = TestBed.inject(GoogleMaps).load('sr');
    // The config request goes out after a microtask.
    await Promise.resolve();
    answer(backend.expectOne('maps-config.json'));
    return result;
  }

  it('is null and never loads Google when the config file is missing', async () => {
    expect(
      await load((req) => req.flush(null, { status: 404, statusText: 'Not Found' })),
    ).toBeNull();
    expect(loader.setOptions).not.toHaveBeenCalled();
    expect(loader.importLibrary).not.toHaveBeenCalled();
  });

  it('is null and never loads Google when the key is empty', async () => {
    expect(await load((req) => req.flush({ apiKey: '  ', mapId: '' }))).toBeNull();
    expect(loader.setOptions).not.toHaveBeenCalled();
  });

  it('loads the libraries with the key and language, once', async () => {
    const maps = await load((req) => req.flush({ apiKey: 'key-1' }));
    expect(maps).not.toBeNull();
    expect(loader.setOptions).toHaveBeenCalledWith({ key: 'key-1', v: 'weekly', language: 'sr' });
    expect(loader.importLibrary.mock.calls.map((c) => c[0])).toEqual(['places', 'maps', 'marker']);

    expect(await TestBed.inject(GoogleMaps).load('en')).toBe(maps);
    expect(loader.setOptions).toHaveBeenCalledTimes(1);
  });

  it('is null when Google fails to load', async () => {
    loader.importLibrary.mockRejectedValue(new Error('blocked'));
    expect(await load((req) => req.flush({ apiKey: 'key-1' }))).toBeNull();
  });

  it('sets authFailed when Google rejects the key later', async () => {
    const service = TestBed.inject(GoogleMaps);
    await load((req) => req.flush({ apiKey: 'key-1' }));
    expect(service.authFailed()).toBe(false);
    (window as { gm_authFailure?: () => void }).gm_authFailure!();
    expect(service.authFailed()).toBe(true);
  });

  describe('the loaded API', () => {
    let tokens: object[];
    let place: {
      location: { lat(): number; lng(): number } | null;
      fetchFields: ReturnType<typeof vi.fn>;
    };
    let fetchSuggestions: ReturnType<typeof vi.fn>;
    let map: { setCenter: ReturnType<typeof vi.fn> };
    let pin: { position: unknown };
    let MapClass: ReturnType<typeof vi.fn>;
    let MarkerClass: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      tokens = [];
      place = { location: { lat: () => 44.81, lng: () => 20.46 }, fetchFields: vi.fn() };
      fetchSuggestions = vi.fn().mockResolvedValue({
        suggestions: [
          {
            placePrediction: { text: { toString: () => 'Кнез Михаилова 1' }, toPlace: () => place },
          },
          { placePrediction: null },
        ],
      });
      map = { setCenter: vi.fn() };
      pin = { position: null };
      MapClass = vi.fn(function () {
        return map;
      });
      MarkerClass = vi.fn(function (options: { position: unknown }) {
        pin.position = options.position;
        return pin;
      });
      const libraries: Record<string, unknown> = {
        places: {
          AutocompleteSessionToken: function (this: object) {
            tokens.push(this);
          },
          AutocompleteSuggestion: { fetchAutocompleteSuggestions: fetchSuggestions },
        },
        maps: { Map: MapClass },
        marker: { AdvancedMarkerElement: MarkerClass },
      };
      loader.importLibrary.mockImplementation((name: string) => Promise.resolve(libraries[name]));
    });

    const loaded = async () =>
      (await load((req) => req.flush({ apiKey: 'key-1', mapId: 'map-1' })))!;
    const sessionOf = (call: number) => fetchSuggestions.mock.calls[call][0].sessionToken;

    it('reuses one session token until a pick resolves, then starts a new one', async () => {
      const maps = await loaded();
      const [first] = await maps.suggest('Кнез', 'sr');
      await maps.suggest('Кнез Ми', 'en');
      expect(fetchSuggestions.mock.calls[1][0]).toMatchObject({ input: 'Кнез Ми', language: 'en' });
      expect(sessionOf(0)).toBe(sessionOf(1));

      expect(await first.resolve()).toEqual({
        address: 'Кнез Михаилова 1',
        latitude: 44.81,
        longitude: 20.46,
      });
      expect(place.fetchFields).toHaveBeenCalledWith({ fields: ['location'] });

      await maps.suggest('Теразије', 'sr');
      expect(sessionOf(2)).not.toBe(sessionOf(1));
      expect(tokens).toHaveLength(2);
    });

    it('starts a new session after endSession', async () => {
      const maps = await loaded();
      await maps.suggest('Кнез', 'sr');
      maps.endSession();
      await maps.suggest('Кнез', 'sr');
      expect(sessionOf(1)).not.toBe(sessionOf(0));
    });

    it('leaves out suggestions without a place prediction, and resolves a place without coordinates to null', async () => {
      const maps = await loaded();
      const suggestions = await maps.suggest('Кнез', 'sr');
      expect(suggestions.map((s) => s.text)).toEqual(['Кнез Михаилова 1']);
      place.location = null;
      expect(await suggestions[0].resolve()).toBeNull();
    });

    it('creates one map with a marker per element, and moves them on later calls', async () => {
      const maps = await loaded();
      const element = document.createElement('div');
      maps.showMap(element, { address: 'A', latitude: 44.8, longitude: 20.4 });
      expect(MapClass).toHaveBeenCalledWith(
        element,
        expect.objectContaining({ center: { lat: 44.8, lng: 20.4 }, mapId: 'map-1' }),
      );
      expect(pin.position).toEqual({ lat: 44.8, lng: 20.4 });

      maps.showMap(element, { address: 'B', latitude: 45.25, longitude: 19.84 });
      expect(MapClass).toHaveBeenCalledTimes(1);
      expect(MarkerClass).toHaveBeenCalledTimes(1);
      expect(map.setCenter).toHaveBeenCalledWith({ lat: 45.25, lng: 19.84 });
      expect(pin.position).toEqual({ lat: 45.25, lng: 19.84 });

      maps.showMap(document.createElement('div'), { address: 'C', latitude: 1, longitude: 2 });
      expect(MapClass).toHaveBeenCalledTimes(2);
    });
  });
});
