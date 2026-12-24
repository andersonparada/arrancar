import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { bloqueoPorEmbargo } from './bloqueo-por-embargo';

describe('el pago detenido por un embargo', () => {
  it('se queda con el mensaje del servidor', () => {
    const error = new ErrorApi(422, { codigo: 'finiquito_con_embargo_sin_considerar', mensaje: 'No pague: …' });

    expect(bloqueoPorEmbargo(error)).toBe('No pague: …');
  });

  it('no toma otros errores', () => {
    expect(bloqueoPorEmbargo(new ErrorApi(422, { codigo: 'recibo_ya_pagado', mensaje: 'Ya se pagó' }))).toBeNull();
    expect(bloqueoPorEmbargo(new Error('Sin conexión'))).toBeNull();
  });
});
