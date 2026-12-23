import { describe, expect, it } from 'vitest';
import { movimientosLigadosAPagos, type PagoDeUnMovimiento } from './pagos-que-ligan.js';

const TODO = ['anular', 'corregir', 'desmarcar', 'eliminar', 'reclasificar'];

const pago = (cambios: Partial<PagoDeUnMovimiento> = {}): PagoDeUnMovimiento => ({
  movimientoId: 'm-1',
  pagoId: 'p-1',
  numero: '4',
  forma: 'nota_ligada',
  estado: 'vigente',
  montoCentavos: 10_000,
  movimientoCentavos: 10_000,
  ...cambios,
});

describe('los movimientos que los pagos tienen ligados', () => {
  it('con un pago vigente impide todo y dice su número; lo anulado no se menciona', () => {
    const ligados = movimientosLigadosAPagos([pago({ pagoId: 'p-0', estado: 'anulado' }), pago()]);

    expect(ligados).toEqual([
      {
        movimientoId: 'm-1',
        impide: TODO,
        liga: {
          modulo: 'cuentas-por-pagar',
          clase: 'pagos',
          situacion: 'vigente',
          documentos: [{ id: 'p-1', numero: '4' }],
        },
      },
    ]);
  });

  it('varios pagos que no llegan al monto la aplican en parte; si llegan, entera', () => {
    const parte = pago({ montoCentavos: 3_000 });
    const otra = pago({ pagoId: 'p-2', numero: '7', montoCentavos: 3_000 });
    const resto = pago({ pagoId: 'p-3', numero: '9', montoCentavos: 4_000 });

    const [enParte] = movimientosLigadosAPagos([parte, otra]);
    const [entera] = movimientosLigadosAPagos([parte, otra, resto]);

    expect(enParte?.liga.situacion).toBe('vigente_en_parte');
    expect(enParte?.liga.documentos.map(({ numero }) => numero)).toEqual(['4', '7']);
    expect(entera?.liga.situacion).toBe('vigente');
  });

  it('con solo pagos anulados impide eliminar, y lo que emitió el pago lo protege su origen', () => {
    const ligados = movimientosLigadosAPagos([
      pago({ estado: 'anulado' }),
      pago({ movimientoId: 'm-2', forma: 'cheque' }),
      pago({ movimientoId: 'm-3', forma: 'cheque', estado: 'anulado' }),
    ]);

    expect(ligados).toEqual([
      {
        movimientoId: 'm-1',
        impide: ['eliminar'],
        liga: { modulo: 'cuentas-por-pagar', clase: 'pagos', situacion: 'anulada', documentos: [] },
      },
    ]);
  });

  it('el sustituto de una decisión deshecha no se elimina ni se blanquea, y se menciona una sola vez', () => {
    const ligados = movimientosLigadosAPagos(
      [pago({ estado: 'anulado' })],
      [
        { movimientoId: 'm-1', vigente: false },
        { movimientoId: 'm-2', vigente: false },
        { movimientoId: 'm-2', vigente: false },
        { movimientoId: 'm-3', vigente: true },
      ],
    );

    const anulada = { modulo: 'cuentas-por-pagar', clase: 'pagos', situacion: 'anulada', documentos: [] };
    expect(ligados).toEqual([
      { movimientoId: 'm-1', impide: ['eliminar'], liga: anulada },
      { movimientoId: 'm-2', impide: ['blanquear', 'eliminar'], liga: anulada },
    ]);
  });

  it('con 30,000 pagos responde en un solo recorrido', () => {
    const pagos = Array.from({ length: 30_000 }, (_, i) => pago({ movimientoId: `m-${i}`, pagoId: `p-${i}` }));
    const inicio = performance.now();

    expect(movimientosLigadosAPagos(pagos)).toHaveLength(30_000);
    expect(performance.now() - inicio).toBeLessThan(2_000);
  });
});
