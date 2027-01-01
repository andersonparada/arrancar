import { describe, expect, it } from 'vitest';
import type { VentasSinFacturaAlCorte } from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { hallazgosDeVentasSinFactura } from './hallazgos-de-ventas-sin-factura.js';

const movimiento = (fecha: string, montoCentavos: number) => ({
  ...{ fecha, montoCentavos, numero: 1, glosa: 'Partida', documentoId: null, deVenta: false },
});

const ventas = (cambios: Partial<VentasSinFacturaAlCorte> = {}): VentasSinFacturaAlCorte => ({
  ...{ completo: true, cuantas: 3, ivaCentavos: 3240, conLibro: true },
  ...cambios,
});

const hallazgos = (saldo: number, respuesta: VentasSinFacturaAlCorte | null) =>
  hallazgosDeVentasSinFactura({
    hasta: '2027-01-31',
    contabilidad: {
      ...{ cuenta: '2.1.30', conError: [] },
      movimientos: [movimiento('2027-01-15', saldo), movimiento('2027-02-01', 999)],
    },
    ventas: respuesta,
  });

describe('aviso de ventas sin factura al cerrar el mes', () => {
  it('avisa con el monto aparte y nunca pide motivo', () => {
    const [aviso, ...otros] = hallazgos(3240, ventas());

    expect(otros).toEqual([]);
    expect(aviso).toMatchObject({ nivel: 'aviso', soloAlRevisar: ' IVA de esas ventas: Q 32.40.' });
    expect(aviso?.mensaje).toContain('3 ventas entregadas hasta el 31 de enero no tenían su factura registrada');
    expect(aviso?.mensaje).toContain('Puede cerrar el mes.');
  });

  it('dice una sola en singular', () => {
    expect(hallazgos(1200, ventas({ cuantas: 1, ivaCentavos: 1200 }))[0]?.mensaje).toMatch(
      /^1 venta entregada hasta el 31 de enero no tenía/,
    );
  });

  it('avisa el saldo al revés y que no coincide', () => {
    const codigos = hallazgos(-1200, ventas({ cuantas: 0, ivaCentavos: 0 })).map(({ codigo }) => codigo);

    expect(codigos).toEqual(['iva_sin_factura_al_reves', 'iva_sin_factura_no_coincide']);
  });

  it('con Ventas y cobros apagado avisa el saldo sin nombrar el reporte', () => {
    const [aviso] = hallazgos(3240, null);

    expect(aviso?.mensaje).toContain('Revise los movimientos de la cuenta con su contador.');
    expect(aviso?.mensaje).not.toContain('pendientes de factura');
  });

  it('sin saldo ni ventas no dice nada', () => {
    expect(hallazgos(0, ventas({ cuantas: 0, ivaCentavos: 0 }))).toEqual([]);
    expect(hallazgos(0, null)).toEqual([]);
  });
});
