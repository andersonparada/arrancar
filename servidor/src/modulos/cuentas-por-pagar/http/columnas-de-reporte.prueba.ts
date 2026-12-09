import { describe, expect, it } from 'vitest';
import { agruparPorMoneda } from './columnas-de-reporte.js';
import { aFilasExportadasDeDocumentos, columnasDeDocumentosAUnaFecha } from './documentos-a-una-fecha.columnas.js';
import type { ReporteDeDocumentosAUnaFechaDto } from '../aplicacion/dto/saldos-al-corte.dto.js';

describe('agruparPorMoneda', () => {
  it('pone los quetzales primero, luego las monedas por código, y conserva el orden dentro de cada una', () => {
    const filas = [
      { moneda: 'USD', n: 1 },
      { moneda: 'GTQ', n: 2 },
      { moneda: 'EUR', n: 3 },
      { moneda: 'USD', n: 4 },
      { moneda: 'GTQ', n: 5 },
    ];

    expect(agruparPorMoneda(filas).map(({ n }) => n)).toEqual([2, 5, 3, 1, 4]);
  });
});

describe('Excel de R2 con moneda extranjera', () => {
  const cargo = (moneda: string, equivalente: string | null) =>
    ({
      moneda,
      proveedorNombre: 'Proveedor',
      proveedorNit: null,
      tipo: 'FACT',
      serie: null,
      numero: '1',
      fechaEmision: '2026-01-01',
      vencimiento: null,
      diasVencido: null,
      tramo: 'por_vencer',
      estadoDePago: 'pendiente',
      autorizado: true,
      contrasena: null,
      saldo: '100.00',
      tipoDeCambio: moneda === 'GTQ' ? null : '7.5',
      equivalenteEnQuetzales: equivalente,
    }) as never;

  const reporte = {
    corte: '2026-01-31',
    filas: [cargo('USD', '750.00'), cargo('GTQ', null)],
    totalesPorMoneda: [],
    saldoGeneralEnQuetzales: null,
    avisos: [],
    leyendas: [],
  } as unknown as ReporteDeDocumentosAUnaFechaDto;

  it('trae las columnas Tipo de cambio y Equivalente en quetzales', () => {
    const titulos = columnasDeDocumentosAUnaFecha.map(({ titulo }) => titulo);

    expect(titulos).toContain('Tipo de cambio');
    expect(titulos).toContain('Equivalente en quetzales');
  });

  it('agrupa los cargos por moneda y trae el equivalente por fila', () => {
    const filas = aFilasExportadasDeDocumentos(reporte).filter(({ seccion }) => seccion === 'Documentos');

    expect(filas.map(({ moneda }) => moneda)).toEqual(['GTQ', 'USD']);
    expect(filas[1]).toMatchObject({ tipoDeCambio: '7.5', equivalenteEnQuetzales: '750.00' });
  });
});
