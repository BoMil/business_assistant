/// <reference types="google.maps" />
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { firstValueFrom } from 'rxjs';
import { Location, toLocation } from './location';

/** One Places autocomplete suggestion; `resolve` fetches its coordinates (null when it has none). */
export interface PlaceSuggestion {
  text: string;
  resolve(): Promise<Location | null>;
}

/** What the location field needs from Google Maps, so it can be tested without it. */
export interface Maps {
  /** Places (New) autocomplete suggestions for `input`, in `language`. */
  suggest(input: string, language: string): Promise<PlaceSuggestion[]>;
  /** A map in `element` with a marker at `location`; later calls for the same element move them. */
  showMap(element: HTMLElement, location: Location): void;
  /** Ends the current autocomplete session without a pick (cleared field, page left). */
  endSession(): void;
}

/**
 * `public/maps-config.json` (gitignored; see `maps-config.example.json`). `mapId` is needed for the marker in production;
 * without it Google's demo map id is used.
 */
interface MapsConfig {
  apiKey?: string;
  mapId?: string;
}

/** The loader functions, as a token so tests can replace them (no network). */
export const MAPS_LOADER = new InjectionToken('MAPS_LOADER', {
  factory: () => ({ setOptions, importLibrary }),
});

/**
 * Loads the Google Maps JavaScript API on first use, with the key from `maps-config.json`, so the key is never in the
 * repo and nothing loads until a location field is shown. `load` resolves to null when the file or key is missing or
 * the API fails to load; `authFailed` turns true when Google rejects the key later (e.g. wrong referrer).
 */
@Injectable({ providedIn: 'root' })
export class GoogleMaps {
  private readonly http = inject(HttpClient);
  private readonly loader = inject(MAPS_LOADER);
  private loading?: Promise<Maps | null>;
  readonly authFailed = signal(false);

  /** Loads once; `language` of the first call is the map's language (the API cannot switch it later). */
  load(language: string): Promise<Maps | null> {
    return (this.loading ??= this.init(language));
  }

  private async init(language: string): Promise<Maps | null> {
    try {
      const config = await firstValueFrom(this.http.get<MapsConfig>('maps-config.json'));
      const key = config?.apiKey?.trim();
      if (!key) return null;
      (window as { gm_authFailure?: () => void }).gm_authFailure = () => this.authFailed.set(true);
      this.loader.setOptions({ key, v: 'weekly', language });
      const [places, maps, marker] = await Promise.all([
        this.loader.importLibrary('places'),
        this.loader.importLibrary('maps'),
        this.loader.importLibrary('marker'),
      ]);
      return googleMaps(places, maps, marker, config.mapId || 'DEMO_MAP_ID');
    } catch {
      return null;
    }
  }
}

function googleMaps(
  places: google.maps.PlacesLibrary,
  maps: google.maps.MapsLibrary,
  marker: google.maps.MarkerLibrary,
  mapId: string,
): Maps {
  // One session per search, ended by fetching the picked place's fields (Places billing).
  let session: google.maps.places.AutocompleteSessionToken | undefined;
  const shown = new WeakMap<
    HTMLElement,
    { map: google.maps.Map; pin: google.maps.marker.AdvancedMarkerElement }
  >();
  return {
    async suggest(input, language) {
      session ??= new places.AutocompleteSessionToken();
      const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input,
        language,
        sessionToken: session,
      });
      return suggestions.flatMap(({ placePrediction: prediction }) => {
        if (!prediction) return [];
        const text = prediction.text.toString();
        return [
          {
            text,
            resolve: async () => {
              const place = prediction.toPlace();
              await place.fetchFields({ fields: ['location'] });
              session = undefined;
              return toLocation(text, place.location);
            },
          },
        ];
      });
    },
    endSession() {
      session = undefined;
    },
    showMap(element, { latitude: lat, longitude: lng }) {
      const position = { lat, lng };
      const current = shown.get(element);
      if (current) {
        current.map.setCenter(position);
        current.pin.position = position;
        return;
      }
      const map = new maps.Map(element, {
        center: position,
        zoom: 15,
        mapId,
        disableDefaultUI: true,
        zoomControl: true,
      });
      shown.set(element, { map, pin: new marker.AdvancedMarkerElement({ map, position }) });
    },
  };
}
