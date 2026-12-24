import { Client } from '../../../core/business/business.models';

/** `POST /clients` and `PUT /clients/{id}` body: the client's fields without the id. */
export type ClientRequest = Omit<Client, 'id'>;
