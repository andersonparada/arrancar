import { describe, expect, it } from 'vitest';
import { resumirAnulacionesPasadas } from './anulaciones-de-dias-anteriores.js';
import { armarFacturasElectronicas } from './facturas-electronicas.js';
import type { AnulacionLeida } from './filas-de-facturas.js';
import { tiempoTranscurrido } from './tiempo-transcurrido.js';

const anulacion = (cambios: Partial<AnulacionLeida> = {}): AnulacionLeida => ({
  ...{ pedidaEl: '2026-12-20', pedidaEn: '2026-12-20T16:00:00+00:00', fechaDeLaVenta: '2026-12-18' },
  ...{ segundos: 2 * 86_400, venta: '1', factura: 'A-1', cajaId: 'c', caja: 'Mostrador', vendio: 'Ana' },
  ...{ usuarioId: 'u1', usuario: 'Ana', autorizo: 'Ana', autoaprobada: true, estado: 'hecho' },
  ...{ motivo: 'Se arrepintió', totalCentavos: 112_000 },
  ...cambios,
});

describe('tiempo desde la venta', () => {
  it.each([
    [30, 'menos de 1 min'],
    [25 * 60, '25 min'],
    [3 * 3600 + 300, '3 h 5 min'],
    [86_400, '1 día 0 h'],
    [2 * 86_400 + 4 * 3600, '2 días 4 h'],
    [-5, 'menos de 1 min'],
  ])('%i segundos se lee «%s»', (segundos, texto) => expect(tiempoTranscurrido(segundos)).toBe(texto));
});

describe('facturas certificadas y anuladas', () => {
  it('junta por usuario y caja, y promedia lo que tardó en anular', () => {
    const delDia = anulacion({ fechaDeLaVenta: '2026-12-20', segundos: 600, autoaprobada: false });

    const reporte = armarFacturasElectronicas({ certificaciones: [], anulaciones: [anulacion(), delDia] });

    expect(reporte.secciones[0]!.filas).toEqual([
      expect.objectContaining({ usuario: 'Ana', anulaciones: 2, anterior: 1, certificadas: 0, promedio: '1 día 0 h' }),
    ]);
    expect(reporte.totales.map((total) => total.valor)).toEqual(['0', '2', '1', '1']);
    expect(reporte.secciones[1]!.filas[0]).toMatchObject({ dias: 2, total: '1120.00', estado: 'Anulada' });
  });

  it('el aviso no cuenta lo del mismo día ni lo que pidió quien mira', () => {
    const pedidas = [
      anulacion(),
      anulacion({ fechaDeLaVenta: '2026-12-20' }),
      anulacion({ usuarioId: 'dueno', pedidaEn: '2026-12-20T20:00:00+00:00' }),
    ];

    expect(resumirAnulacionesPasadas(pedidas, 'dueno')).toEqual({ cuantas: 1, ultimaEn: '2026-12-20T16:00:00+00:00' });
  });
});
