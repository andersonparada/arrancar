import { describe, expect, it } from 'vitest';
import type { PendienteDeCapitalizar } from '../../puertos/puente-de-compras.js';
import { avisosDeLaPuente, lineasDeLaPuente } from './puente-en-la-apertura.js';

const grupo = (cantidad = 0, montoCentavos = 0) => ({ cantidad, montoCentavos });

const pendiente = (cambios: Partial<PendienteDeCapitalizar> = {}): PendienteDeCapitalizar => ({
  saldoCentavos: 0,
  compras: grupo(),
  notas: grupo(),
  ...cambios,
});

describe('la puente de compras de activos en la apertura', () => {
  it('con saldo cero no hay línea ni avisos', () => {
    expect(lineasDeLaPuente(pendiente())).toEqual([]);
    expect(avisosDeLaPuente(pendiente())).toEqual([]);
  });

  it.each([1_000_000, -1_000_000])('la línea va con su signo (%i) y toda como movimiento posterior', (saldo) => {
    expect(lineasDeLaPuente(pendiente({ saldoCentavos: saldo }))).toEqual([
      {
        rol: 'puente_compras_de_activos',
        llave: null,
        terceroId: null,
        montoCentavos: saldo,
        cargaInicialCentavos: 0,
        etiqueta: 'Compras de activos por capitalizar',
      },
    ]);
  });

  it('cuenta las compras sin capitalizar, en singular y en plural', () => {
    expect(avisosDeLaPuente(pendiente({ compras: grupo(1, 100_000) }))).toEqual([
      'Hay 1 compra de activos sin capitalizar antes del inicio, por Q 1,000.00.',
    ]);
    expect(avisosDeLaPuente(pendiente({ compras: grupo(3, 250_050) }))).toEqual([
      'Hay 3 compras de activos sin capitalizar antes del inicio, por Q 2,500.50.',
    ]);
  });

  it('separa las notas de las compras para que los montos expliquen la línea', () => {
    expect(avisosDeLaPuente(pendiente({ compras: grupo(2, 500_000), notas: grupo(1, 100_000) }))).toEqual([
      'Hay 2 compras de activos sin capitalizar antes del inicio, por Q 5,000.00. También hay 1 nota de crédito sin ' +
        'aplicar, por Q 1,000.00.',
    ]);
  });

  it('con solo notas, lo dice de las notas', () => {
    expect(avisosDeLaPuente(pendiente({ notas: grupo(2, 100_000) }))).toEqual([
      'Hay 2 notas de crédito de activos sin aplicar antes del inicio, por Q 1,000.00.',
    ]);
  });
});
