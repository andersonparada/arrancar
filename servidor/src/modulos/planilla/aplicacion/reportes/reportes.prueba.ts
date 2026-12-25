import { describe, expect, it } from 'vitest';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { armarReporte } from './armar-reporte.js';
import { CATALOGO_DE_REPORTES } from './catalogo-de-reportes.js';
import { hojasDeReporte } from './hojas-de-reporte.js';
import { libroDeSalarios } from './libro-de-salarios.js';
import { contingenciaLaboral } from './reportes-de-contingencia.js';
import { trabajoPorDia } from './reportes-del-dia.js';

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

    expect(sinDinero.map((reporte) => reporte.clave)).toEqual([
      'datos-incompletos',
      'cuadrillas',
      'trabajo-por-dia',
      'contingencia-laboral',
    ]);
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
      lectura: filas,
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: false,
    });

    expect(reporte.columnas.map((c) => c.clave)).not.toContain('monto');
    expect(Object.keys(reporte.filas[0]!)).toEqual(['aviso', 'naturaleza', 'trabajador', 'desde', 'detalle']);
  });

  it('suma en centavos enteros sin errores de coma flotante', () => {
    const fila = (liquido: string) => ({ liquido, total: liquido });
    const reporte = armarReporte({
      definicion: libroDeSalarios,
      lectura: [fila('0.10'), fila('0.20'), fila('1000000.05')],
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: true,
    });

    expect(reporte.totales).toMatchObject({ liquido: '1000000.35', total: '1000000.35' });
    expect(reporte.desde).toBe('2026-01-01');
  });

  it('«Trabajo por día» suma los días y las horas extra sin recortar decimales, también sin ver montos', () => {
    const reporte = armarReporte({
      definicion: trabajoPorDia,
      lectura: [
        { dias: '0.625', horasExtra: '2', importe: '81.25' },
        { dias: '1', horasExtra: null },
        { dias: '0.125' },
      ],
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: false,
    });

    expect(reporte.totales).toEqual({ dias: '1.75', horasExtra: '2' });
  });
});

describe('Excel del reporte', () => {
  it('lleva el dinero como número, la fila de totales y los datos de la empresa', () => {
    const reporte = armarReporte({
      definicion: libroDeSalarios,
      lectura: [{ planilla: '1-2026', trabajador: '=HYPERLINK("x")', liquido: '120.50', total: '120.50' }],
      empresa: EMPRESA,
      filtro: FILTRO,
      verMontos: true,
    });

    const [cuerpo, datos] = hojasDeReporte(reporte);
    const columnas = cuerpo!.encabezados;

    expect(cuerpo!.filas).toHaveLength(2);
    expect(cuerpo!.filas[0]![columnas.indexOf('Líquido a recibir')]).toBe(120.5);
    expect(cuerpo!.filas[0]![columnas.indexOf('Nombre')]).toBe('=HYPERLINK("x")');
    expect(cuerpo!.filas[1]![0]).toBe('Totales');
    expect(datos!.filas.flat()).toContain('Finca de prueba');
  });
});

describe('un reporte que es solo secciones', () => {
  it('cada hoja de Excel lleva su subtotal y no hay hoja ni total general', () => {
    const columnas = [
      { clave: 'trabajador', titulo: 'Trabajador', tipo: 'texto' as const },
      { clave: 'monto', titulo: 'Monto', tipo: 'dinero' as const },
    ];
    const seccion = (titulo: string, monto: string) => ({
      clave: titulo,
      titulo,
      columnas,
      filas: [{ trabajador: 'Ana', monto }],
      notas: [],
      totales: { monto },
    });
    const hojas = hojasDeReporte({
      clave: 'novedades',
      titulo: 'Novedades',
      empresa: { nombre: 'Finca', nit: null },
      desde: '2026-01-01',
      hasta: '2026-01-31',
      columnas: [],
      filas: [],
      totales: null,
      secciones: [seccion('Se le debe a la persona', '50.00'), seccion('Condonaciones', '200.00')],
      notas: [],
    });

    expect(hojas.map(({ nombre }) => nombre)).toEqual(['Se le debe a la persona', 'Condonaciones', 'Datos']);
    expect(hojas[0]!.filas.at(-1)).toEqual(['Totales', 50]);
    expect(hojas[1]!.filas.at(-1)).toEqual(['Totales', 200]);
  });
});
