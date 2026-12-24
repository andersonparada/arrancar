import { expect, it } from 'vitest';
import { mensajeDeError } from './mensaje-de-error.js';

it('una conexión rechazada en IPv4 e IPv6 dice las dos causas en vez de quedar en blanco', () => {
  const error = new AggregateError([new Error('ECONNREFUSED ::1:5433'), new Error('ECONNREFUSED 127.0.0.1:5433')]);
  expect(mensajeDeError(error)).toBe('ECONNREFUSED ::1:5433\nECONNREFUSED 127.0.0.1:5433');
  expect(mensajeDeError(new Error('La demo no está cargada'))).toBe('La demo no está cargada');
});
