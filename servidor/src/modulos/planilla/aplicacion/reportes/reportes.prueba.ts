import { describe, expect, it } from 'vitest';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { armarReporte } from './armar-reporte.js';
import { CATALOGO_DE_REPORTES } from './catalogo-de-reportes.js';
import { hojasDeReporte } from './hojas-de-reporte.js';
import { contingenciaLaboral, libroDeSalarios } from './reportes-de-personal.js';

const EMPRESA = { nombre: 'Finca de prueba', nit: '1234567-8' };
const FILTRO = { desde: '2026-01-01', hasta: '2026-12-31' };

describe('catálogo de reportes', () => {
  it('cada reporte tiene una clave única y sus columnas de totales existen', () => {
    const claves = CATALOGO_DE_REPORTES.map((reporte) => reporte.clave);

    expect(new Set(claves).size).toBe(claves.length);
    for (const reporte of CATALOGO_DE_REPORTES) {
      const deColumnas = reporte.columnas.map((c) => c.clave);
      expect(
        reporte.sumar.every((clave) => deColumnas.includes(clave)),
        reporte.clave,
      ).toBe(true);
    }
  });

  it('los reportes que no son todo dinero dejan fuera sus columnas de dinero sin ver montos', () => {
    const sinDinero = CATALOGO_DE_REPORTES.filter((reporte) => !reporte.conMontos);

    expect(sinDinero.map((reporte) => reporte.clave)).toEqual(['datos-incompletos', 'contingencia-laboral']);
  });
});

describe('armar el reporte', () => {
  const filas: FilaDeReporte[] = [
    { aviso: 'a', trabajador: 'Ana', desde: null, detalle: 'x', monto: '10.10', sobra: 'no' },
    { aviso: 'b', trabajador: 'Beto', desde: null, detalle: 'y', monto: '0.20', sobra: 'no' },
  ];

  it('quita las columnas de dinero cuando no se ven montos y no deja claves de más', () => {
    const reporte = armarReporte({
      definicion: contingenciaLaboral,
      filas,
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: false,
    });

    expect(reporte.columnas.map((c) => c.clave)).not.toContain('monto');
    expect(Object.keys(reporte.filas[0]!)).toEqual(['aviso', 'trabajador', 'desde', 'detalle']);
  });

  it('suma en centavos enteros sin errores de coma flotante', () => {
    const fila = (neto: string) => ({ neto, devengado: neto });
    const reporte = armarReporte({
      definicion: libroDeSalarios,
      filas: [fila('0.10'), fila('0.20'), fila('1000000.05')],
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: true,
    });

    expect(reporte.totales).toMatchObject({ neto: '1000000.35', devengado: '1000000.35' });
    expect(reporte.desde).toBe('2026-01-01');
  });
});

describe('Excel del reporte', () => {
  it('lleva el dinero como número, la fila de totales y los datos de la empresa', () => {
    const reporte = armarReporte({
      definicion: libroDeSalarios,
      filas: [{ planilla: '1-2026', trabajador: '=HYPERLINK("x")', neto: '120.50', devengado: '120.50' }],
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: true,
    });

    const [cuerpo, datos] = hojasDeReporte(reporte);
    const columnas = cuerpo!.encabezados;

    expect(cuerpo!.filas).toHaveLength(2);
    expect(cuerpo!.filas[0]![columnas.indexOf('Neto')]).toBe(120.5);
    expect(cuerpo!.filas[0]![columnas.indexOf('Trabajador')]).toBe('=HYPERLINK("x")');
    expect(cuerpo!.filas[1]![0]).toBe('Totales');
    expect(datos!.filas.flat()).toContain('Finca de prueba');
  });
});
