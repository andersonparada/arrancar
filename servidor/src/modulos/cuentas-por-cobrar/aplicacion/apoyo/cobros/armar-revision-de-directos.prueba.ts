import { describe, expect, it } from 'vitest';
import type { VentaSinCajaAnulada } from '../../puertos/puertos-de-la-revision-de-directos.js';
import {
  AVISO_DEL_CHEQUE_DEVUELTO,
  AVISO_DEL_LIBRO_DE_VENTAS,
  avisosDeLaRevision,
  noSeCobroPorPersona,
} from './armar-revision-de-directos.js';

const anulada = (cambios: Partial<VentaSinCajaAnulada>): VentaSinCajaAnulada => ({
  ventaId: 'v1',
  fechaDeAnulacion: '2027-01-08',
  fechaDeVenta: '2026-12-12',
  numero: 'CV-1',
  cliente: 'Ana',
  medio: 'Efectivo',
  montoCentavos: 10_000,
  devueltoCon: 'no_se_cobro',
  vendio: 'Vera',
  anulo: 'Vera',
  autorizo: 'Berta',
  autoaprobada: false,
  ...cambios,
});

describe('«No se cobró» por persona', () => {
  it('cuenta ventas y no pagos, por vendedor y autorizador, con las autoaprobadas aparte', () => {
    const filas = [
      anulada({}),
      anulada({ montoCentavos: 5_000 }),
      anulada({ ventaId: 'v2', autorizo: 'Vera', autoaprobada: true }),
      anulada({ ventaId: 'v3', devueltoCon: 'efectivo' }),
    ];

    expect(noSeCobroPorPersona(filas)).toEqual([
      { persona: 'Vera', papel: 'vendio', cantidad: 2, total: '250.00' },
      { persona: 'Berta', papel: 'autorizo', cantidad: 1, total: '150.00' },
      { persona: 'Vera', papel: 'autoaprobo', cantidad: 1, total: '100.00' },
    ]);
  });

  it('avisa del cheque que no se puede comprobar y solo nombra Libro de ventas si la cuenta lo tiene', () => {
    const vacia = {
      noSeCobro: [],
      registradoDespuesDelCorte: [],
      faltantesPorPersona: [],
      salidaAlDepositar: { salio: '0.00', depositado: '0.00', faltante: '0.00', sobrante: '0.00' },
    };
    const conCheque = {
      ...vacia,
      ventasAnuladas: [{ ...anulada({ devueltoCon: 'mismo_cheque' }), monto: '1.00' }],
    };

    expect(avisosDeLaRevision({ ...vacia, ventasAnuladas: [] }, false)).toEqual([]);
    expect(avisosDeLaRevision(conCheque, true)).toEqual([AVISO_DEL_CHEQUE_DEVUELTO, AVISO_DEL_LIBRO_DE_VENTAS]);
  });
});
