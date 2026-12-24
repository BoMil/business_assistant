import { Client } from './business.models';
import { filterClients } from './clients';

function client(overrides: Partial<Client>): Client {
  return {
    id: 'id',
    name: 'N',
    phoneNumber: '060',
    email: 'n@x.rs',
    locationAddress: null,
    locationLatitude: null,
    locationLongitude: null,
    description: null,
    ...overrides,
  };
}

const clients = [
  client({ id: 'm', name: 'Марко', email: 'marko@firma.rs', phoneNumber: '0641112222' }),
  client({ id: 'a', name: 'Ана', email: 'ana@firma.rs', locationAddress: 'Кнез Михаилова 1' }),
  client({ id: 'b', name: 'Бојан', email: 'bojan@drugo.rs' }),
];

const ids = (q?: string) => filterClients(clients, q, 'sr').map((c) => c.id);

describe('filterClients', () => {
  it('returns everything sorted by name without a query', () => {
    expect(ids()).toEqual(['a', 'b', 'm']);
    expect(ids('   ')).toEqual(['a', 'b', 'm']);
  });

  it('searches name, email, phone and address case-insensitively', () => {
    expect(ids(' марко ')).toEqual(['m']);
    expect(ids('DRUGO')).toEqual(['b']);
    expect(ids('064111')).toEqual(['m']);
    expect(ids('михаилова')).toEqual(['a']);
    expect(ids('firma')).toEqual(['a', 'm']);
  });

  it('does not mutate the input', () => {
    const copy = [...clients];
    filterClients(clients, undefined, 'sr');
    expect(clients).toEqual(copy);
  });
});
