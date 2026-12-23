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

  /** El saldo de una línea que solo explican las compras y las notas. */
  const explicado = (compras = grupo(), notas = grupo()) =>
    pendiente({ compras, notas, saldoCentavos: compras.montoCentavos - notas.montoCentavos });

  it('cuenta las compras sin capitalizar y aconseja descartar, en singular y en plural', () => {
    expect(avisosDeLaPuente(explicado(grupo(1, 100_000)))).toEqual([
      'Hay 1 compra de activos sin capitalizar antes del inicio, por Q 1,000.00. Si ya está en los saldos iniciales ' +
        'o es un gasto, descártela antes de armar la apertura.',
    ]);
    expect(avisosDeLaPuente(explicado(grupo(3, 250_050)))).toEqual([
      'Hay 3 compras de activos sin capitalizar antes del inicio, por Q 2,500.50. Si alguna ya está en los saldos ' +
        'iniciales o es un gasto, descártela antes de armar la apertura.',
    ]);
  });

  it('separa las notas de las compras para que los montos expliquen la línea', () => {
    expect(avisosDeLaPuente(explicado(grupo(2, 500_000), grupo(1, 100_000)))).toEqual([
      'Hay 2 compras de activos sin capitalizar antes del inicio, por Q 5,000.00. Si alguna ya está en los saldos ' +
        'iniciales o es un gasto, descártela antes de armar la apertura. También hay 1 nota de crédito sin aplicar, ' +
        'por Q 1,000.00.',
    ]);
  });

  it('con solo notas, lo dice de las notas y no aconseja descartar', () => {
    expect(avisosDeLaPuente(explicado(grupo(), grupo(2, 100_000)))).toEqual([
      'Hay 2 notas de crédito de activos sin aplicar antes del inicio, por Q 1,000.00.',
    ]);
  });

  it.each([-1_000_000, 500_000])(
    'si el saldo no es compras menos notas, explica la diferencia sin signo (%i)',
    (diferencia) => {
      const avisos = avisosDeLaPuente(pendiente({ compras: grupo(1, 100_000), saldoCentavos: 100_000 + diferencia }));

      expect(avisos).toHaveLength(2);
      expect(avisos[1]).toBe(
        `La línea incluye Q ${diferencia < 0 ? '10,000.00' : '5,000.00'} de costos capitalizados antes del inicio ` +
          'cuya compra ya no suma en la puente (factura posterior o anulada, o línea descartada o llevada a bien de ' +
          'control). Se cancela con la partida de la factura o de la anulación del costo; no la corrija a mano.',
      );
    },
  );
});
