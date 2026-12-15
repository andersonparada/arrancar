import { describe, expect, it } from 'vitest';
import { opcionesDeEstado } from './filtros-de-pagos';

describe('opcionesDeEstado', () => {
  it('empieza con Todos y lista los estados de cada cosa', () => {
    expect(opcionesDeEstado('pago').map((o) => o.valor)).toEqual(['', 'vigente', 'anulado']);
    expect(opcionesDeEstado('retiro').map((o) => o.valor)).toEqual(['', 'abierto', 'liquidado', 'anulado']);
  });
});
