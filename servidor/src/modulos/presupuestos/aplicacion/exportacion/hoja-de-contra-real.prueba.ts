import { describe, expect, it } from 'vitest';
import type { ContraRealDto, FilaDelReporte } from '../../dominio/contra-real/salida.js';
import { EscritorDeContraRealExceljs } from '../../infraestructura/escritor-de-contra-real.exceljs.js';
import { libroDeContraReal } from './hoja-de-contra-real.js';

const luz: FilaDelReporte = {
  ...{ rubroId: 'luz', nombre: 'Luz', grupo: null, motivoSinComparar: null },
  ...{ original: '100.00', vigente: '120.00', real: '150.00', disponible: '-30.00', facturadoSinContabilizar: '0.00' },
  porMes: [{ mes: '2027-01-01', presupuesto: '120.00', real: '150.00' }],
  ajustes: [{ anio: 2027, monto: '10.00', sumaEnElTotal: false }],
  traidoAlIniciar: [],
};

const reporte: ContraRealDto = {
  meses: ['2027-01-01'],
  secciones: [{ mide: 'gasto', rubros: [luz], sinRubro: null }],
  costoDeLoVendido: null,
  notasDeComprasAnteriores: { gasto: '25.00', compra: '0.00', inversion: '0.00' },
  siembras: null,
  avisos: ['compras_sin_documento'],
};

const libro = () =>
  libroDeContraReal({
    empresa: { nombre: 'Finca', nit: null },
    presupuesto: 'Plan 2027',
    reporte,
    generado: '2027-02-01',
  });

describe('presupuestado y gastado en Excel', () => {
  it('lleva el total de cada rubro, lo de cada mes y lo que hay que saber', () => {
    const { hojas, notas } = libro();

    expect(hojas[0]!.filas[0]).toEqual([
      ...['Gastos', 'Luz', null, '100.00', '120.00', '150.00', '0.00', '-30.00', 10, null],
      'Lo del año entero se muestra y no resta.',
    ]);
    expect(hojas[1]!.filas).toEqual([
      ['Gastos', 'Luz', '2027-01', '120.00', '150.00'],
      ['Gastos', 'Luz', 'Ajustes de cierre 2027', null, '10.00'],
    ]);
    expect(notas).toHaveLength(2);
  });

  it('se escribe como un archivo de Excel', async () => {
    const excel = await new EscritorDeContraRealExceljs().escribir(libro());

    expect(excel.subarray(0, 2).toString()).toBe('PK');
  });
});
