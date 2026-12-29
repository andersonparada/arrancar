import { describe, expect, it } from 'vitest';
import type { DineroPorMesDto } from '../../dominio/dinero/salida.js';
import { EscritorDeContraRealExceljs } from '../../infraestructura/escritor-de-contra-real.exceljs.js';
import { libroDeDinero } from './hoja-de-dinero.js';

const dinero: DineroPorMesDto = {
  hoy: '2027-05-10',
  empieza: '100.00',
  saldos: [{ titulo: 'Fondos', total: '100.00', detalle: null }],
  meses: [
    {
      ...{ mes: '2027-05-01', empieza: '100.00', entra: '0.00', sale: '150.00', termina: '-50.00' },
      lineas: [{ origen: 'Cuentas', concepto: null, sentido: 'sale', monto: '130.00' }],
      impuestos: [{ clase: 'iva', monto: '20.00', calculado: '20.00', ajustado: false, motivo: null }],
    },
  ],
  primerMesEnQueFalta: { mes: '2027-05-01', falta: '50.00' },
  porResponder: [],
  previsto: [],
  sinConfirmar: [
    {
      ...{ renglonId: 'r', rubro: 'Ventas', mes: '2027-04-01', monto: '10.00', sinIva: '10.00' },
      ...{ mesesParaPagar: 0, sentido: 'entra', mide: 'ingreso' },
    },
  ],
  leDebenVencido: [],
  seguimientos: [],
  siembras: null,
  avisos: ['sin_presupuesto_principal'],
  incompleto: true,
  conVentas: false,
};

const libro = libroDeDinero({ empresa: { nombre: 'Finca', nit: null }, dinero, generado: '2027-05-10' });

describe('el Excel de dinero por mes', () => {
  it('lleva los meses, el detalle reservado como total y los impuestos', () => {
    const [meses, detalle, hoy] = libro.hojas;

    expect(meses!.filas).toEqual([['2027-05', '100.00', '0.00', '150.00', '-50.00']]);
    expect(detalle!.filas).toEqual([
      ['2027-05', 'Sale', 'Cuentas', 'Solo el total', '130.00'],
      ['2027-05', 'Sale', 'Impuestos', 'IVA por pagar', '20.00'],
    ]);
    expect(hoy!.filas).toEqual([
      ['Tiene hoy', 'Fondos', 'Solo el total', '100.00'],
      ['¿Todavía lo espera? (sin sumar)', 'Ventas', '2027-04', '10.00'],
    ]);
    expect(libro.notas[0]).toBe('Falta dinero desde 2027-05: Q50.00.');
    expect(libro.notas.join(' ')).toContain('Incompleto');
  });

  it('se escribe como archivo de Excel', async () => {
    const archivo = await new EscritorDeContraRealExceljs().escribir(libro);

    expect(archivo.subarray(0, 2).toString()).toBe('PK');
  });
});
