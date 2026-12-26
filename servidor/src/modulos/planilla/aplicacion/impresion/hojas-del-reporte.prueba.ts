import { describe, expect, it } from 'vitest';
import type { ReporteDePlanilla } from '../dto/impresion.dto.js';
import { hojasDelReporte } from './hojas-del-reporte.js';

const sumas = { montos: {}, devengado: '0.00', descuentos: '0.00', neto: '0.00', aportes: '0.00', provisiones: '0.00' };

const datos = (entrega?: { fecha: string; varias: boolean }) => {
  const reporte = {
    empresa: { nombre: 'Finca', nit: null },
    planilla: {
      numero: 1,
      anio: 2026,
      grupo: 'Semanal',
      desde: '2026-12-14',
      hasta: '2026-12-20',
      fechaDePago: '2026-12-20',
      estado: entrega ? 'pagada' : 'aprobada',
      tipo: 'ordinaria',
      ...(entrega ? { entrega } : {}),
    },
    columnas: [],
    filas: [],
    totales: sumas,
  } as ReporteDePlanilla;
  return hojasDelReporte(reporte)[1]!.filas;
};

describe('la hoja «Datos» del reporte de la planilla', () => {
  it('sin pagar solo dice el pago previsto', () => {
    const rotulos = datos().map(([rotulo]) => rotulo);

    expect(rotulos).toContain('Pago previsto');
    expect(rotulos).not.toContain('Pagada el');
    expect(rotulos).not.toContain('Última entrega');
  });

  it('pagada dice además cuándo, y con varias entregas la última', () => {
    expect(datos({ fecha: '2026-12-22', varias: false })).toContainEqual(['Pagada el', '22/12/2026']);
    expect(datos({ fecha: '2026-12-23', varias: true })).toContainEqual(['Última entrega', '23/12/2026']);
  });
});
