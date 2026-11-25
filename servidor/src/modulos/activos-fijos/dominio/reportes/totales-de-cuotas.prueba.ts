import { describe, expect, it } from 'vitest';
import { cuotasPorActivoYMes, totalesDeCuotas, type CuotaParaReporte } from './totales-de-cuotas.js';

const cuota = (cambios: Partial<CuotaParaReporte>): CuotaParaReporte => ({
  activoId: 'a1',
  codigo: 'AF-0001',
  descripcion: 'Pick-up',
  claseNombre: 'Vehículos',
  periodo: '2026-09-01',
  libro: 'contable',
  montoCentavos: 10_000,
  ocioso: false,
  localidadNombre: 'Finca',
  departamentoNombre: null,
  ...cambios,
});

const cuotas = [
  cuota({}),
  cuota({ libro: 'fiscal', montoCentavos: 12_000 }),
  cuota({
    ...{ activoId: 'a2', codigo: 'AF-0002', claseNombre: 'Cómputo', libro: 'fiscal' },
    ...{ montoCentavos: 5_000, ocioso: true, localidadNombre: null },
  }),
];

describe('totales de las cuotas', () => {
  it('junta los dos libros de cada activo y mes en una fila', () => {
    const filas = cuotasPorActivoYMes(cuotas);

    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({ codigo: 'AF-0001', contableCentavos: 10_000, fiscalCentavos: 12_000 });
    expect(filas[1]).toMatchObject({ codigo: 'AF-0002', contableCentavos: 0, fiscalCentavos: 5_000, ocioso: true });
  });

  it('totaliza por clase, localidad y departamento, y deja aparte la cuota fiscal de los ociosos', () => {
    const totales = totalesDeCuotas(cuotas);

    expect(totales.contableCentavos).toBe(10_000);
    expect(totales.fiscalCentavos).toBe(17_000);
    expect(totales.fiscalDeOciososCentavos).toBe(5_000);
    expect(totales.porClase.map((total) => total.nombre)).toEqual(['Cómputo', 'Vehículos']);
    expect(totales.porLocalidad.map((total) => total.nombre)).toEqual(['Finca', 'Sin localidad']);
    expect(totales.porDepartamento).toEqual([
      { nombre: 'Sin departamento', contableCentavos: 10_000, fiscalCentavos: 17_000 },
    ]);
  });
});
