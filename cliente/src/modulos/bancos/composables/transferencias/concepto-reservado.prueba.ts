import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import { opcionesDeConceptoDeTransferencia } from './concepto-de-transferencia';

const reservado = {
  id: 'r',
  nombre: 'Fondo de caja chica',
  activo: true,
  aplicaA: 'debito',
  claveDeSistema: 'fondo_de_caja_chica',
} as unknown as Concepto;

describe('conceptos reservados en el pago de tarjeta', () => {
  it('nunca se ofrece uno de sistema, aunque su módulo esté apagado (el servidor lo rechaza)', () => {
    expect(opcionesDeConceptoDeTransferencia([reservado], 'pago')).toEqual([]);
  });
});
