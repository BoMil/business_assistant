import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';

/** Same limits as the backend's image upload validator. */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Why `file` would be rejected by `POST /images`, or null when it is fine. */
export function imageError(file: Pick<File, 'type' | 'size'>): 'type' | 'size' | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'type';
  if (file.size > MAX_IMAGE_BYTES) return 'size';
  return null;
}

/** Business `POST /images`, used by every feature that stores an image URL. */
@Injectable({ providedIn: 'root' })
export class ImagesApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/business/images`;

  /** Uploads to the tenant's public blob container; returns the image URL. */
  upload(file: File) {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<string>(this.url, body);
  }
}
