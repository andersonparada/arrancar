import { describe, expect, it } from 'vitest';
import type { ColumnaDeReporte, FilaDeReporte } from '../../servicios/reportes-de-planilla.api';
import {
  aFechaIso,
  alineaALaDerecha,
  atajosDePeriodo,
  columnasConDatos,
  cuantasColumnasVacias,
  errorDelPeriodo,
  nombreDeLaTabla,
  periodoPorOmision,
  textoDeCeldaDeTexto,
} from './edicion-de-reportes';

const columnas: ColumnaDeReporte[] = [
  { clave: 'nombre', titulo: 'Nombre', tipo: 'texto' },
  { clave: 'nit', titulo: 'NIT', tipo: 'texto' },
  { clave: 'monto', titulo: 'Monto', tipo: 'dinero' },
];

describe('períodos', () => {
  it('da la fecha local con ceros', () => {
    expect(aFechaIso(new Date(2026, 2, 5))).toBe('2026-03-05');
  });

  it('por omisión va del 1 de enero a hoy, igual que el servidor', () => {
    expect(periodoPorOmision(new Date(2026, 11, 16))).toEqual({ desde: '2026-01-01', hasta: '2026-12-16' });
  });

  it('los atajos cubren este mes, el mes pasado, este año y el año pasado', () => {
    const atajos = Object.fromEntries(atajosDePeriodo(new Date(2026, 11, 16)).map((a) => [a.clave, a.periodo]));
    expect(atajos['este-mes']).toEqual({ desde: '2026-12-01', hasta: '2026-12-16' });
    expect(atajos['mes-pasado']).toEqual({ desde: '2026-11-01', hasta: '2026-11-30' });
    expect(atajos['este-anio']).toEqual({ desde: '2026-01-01', hasta: '2026-12-16' });
    expect(atajos['anio-pasado']).toEqual({ desde: '2025-01-01', hasta: '2025-12-31' });
  });

  it('el mes pasado de enero es diciembre del año anterior', () => {
    const atajo = atajosDePeriodo(new Date(2027, 0, 10)).find((a) => a.clave === 'mes-pasado');
    expect(atajo?.periodo).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' });
  });

  it('pide las dos fechas y que no vayan al revés', () => {
    expect(errorDelPeriodo({ desde: '', hasta: '2026-01-01' })).toContain('las dos fechas');
    expect(errorDelPeriodo({ desde: '2026-02-01', hasta: '2026-01-01' })).toContain('no puede ser posterior');
    expect(errorDelPeriodo({ desde: '2026-01-01', hasta: '2026-01-01' })).toBeNull();
  });
});

describe('columnas vacías', () => {
  const filas: FilaDeReporte[] = [
    { nombre: 'Ana', nit: null, monto: '10.00' },
    { nombre: 'Luis', nit: '', monto: null },
  ];

  it('quita la que ninguna fila llena y conserva la primera', () => {
    expect(columnasConDatos(columnas, filas).map((c) => c.clave)).toEqual(['nombre', 'monto']);
    expect(cuantasColumnasVacias(columnas, filas)).toBe(1);
  });

  it('la primera se queda aunque esté vacía, y un cero cuenta como dato', () => {
    const conCero = [{ nombre: null, nit: null, monto: '0.00' }];
    expect(columnasConDatos(columnas, conCero).map((c) => c.clave)).toEqual(['nombre', 'monto']);
  });

  it('sin filas no se oculta nada que no sea la columna vacía', () => {
    expect(columnasConDatos(columnas, []).map((c) => c.clave)).toEqual(['nombre']);
  });
});

describe('textos de las celdas', () => {
  it('traduce la naturaleza y los avisos de la contingencia', () => {
    expect(textoDeCeldaDeTexto('naturaleza', 'obligacion')).toBe('Obligación (se provisiona)');
    expect(textoDeCeldaDeTexto('aviso', 'trabajador_sin_igss')).toBe('Trabajador sin IGSS');
    expect(textoDeCeldaDeTexto('aviso', 'relacion_vencida, finiquito_sin_pagar')).toBe(
      'Relación vencida, Finiquito sin pagar',
    );
  });

  it('un código nuevo se lee con espacios y un texto normal queda tal cual', () => {
    expect(textoDeCeldaDeTexto('aviso', 'aviso_nuevo_del_servidor')).toBe('Aviso nuevo del servidor');
    expect(textoDeCeldaDeTexto('nombre', 'dias_pagados')).toBe('dias_pagados');
    expect(textoDeCeldaDeTexto('aviso', 'Ana López')).toBe('Ana López');
  });

  it('alinea a la derecha solo números y dinero', () => {
    expect(alineaALaDerecha({ clave: 'a', titulo: 'A', tipo: 'dinero' })).toBe(true);
    expect(alineaALaDerecha({ clave: 'a', titulo: 'A', tipo: 'entero' })).toBe(true);
    expect(alineaALaDerecha({ clave: 'a', titulo: 'A', tipo: 'fecha' })).toBe(false);
  });

  it('nombra la tabla con su conteo en singular o plural', () => {
    expect(nombreDeLaTabla('ISR', 1)).toBe('ISR: 1 fila');
    expect(nombreDeLaTabla('ISR', 3)).toBe('ISR: 3 filas');
  });
});
