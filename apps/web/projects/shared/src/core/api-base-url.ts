import { InjectionToken } from '@angular/core';

/** Gateway base URL, e.g. `http://localhost:5099`. Provided per app from its environment file. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');
