import { Client } from './business.models';

/** Search (name, email, phone or address, case-insensitive), sorted by name in the active language. */
export function filterClients(clients: Client[], q: string | undefined, lang: string): Client[] {
  const query = (q ?? '').trim().toLowerCase();
  return clients
    .filter(
      (c) =>
        !query ||
        [c.name, c.email, c.phoneNumber, c.locationAddress ?? ''].some((v) =>
          v.toLowerCase().includes(query),
        ),
    )
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}
