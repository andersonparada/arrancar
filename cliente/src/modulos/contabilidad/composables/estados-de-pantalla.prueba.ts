import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FilaComparativa, SeccionComparativa } from '../servicios/estados.api';
import {
  avisoDeDescuadre,
  ejerciciosParaElegir,
  errorDeLosFiltros,
  fechaLocal,
  filaDeTotal,
  filasDeResultados,
  filasDeSeccion,
  filtrosIniciales,
  lineasDeImpresion,
} from './estados-de-pantalla';

const par = { actual: '10.00', anterior: '5.00' };
const seccion = (clave: string, filas: string[] = []): SeccionComparativa => ({
  clave,
  nombre: clave,
  ...par,
  filas: filas.map((f) => ({ clave: f, nombre: f, ...par })),
});
const utilidad = (clave: string): FilaComparativa => ({ clave, nombre: clave, ...par });

describe('filtros de los estados', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('abre con el corte de hoy y el rango desde el 1 de enero', () => {
    expect(filtrosIniciales('2026-11-30')).toEqual({
      corte: '2026-11-30',
      desde: '2026-01-01',
      hasta: '2026-11-30',
      ejercicio: 2026,
    });
  });

  it('da la fecha local con ceros a la izquierda', () => {
    expect(fechaLocal(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('pide el corte, las dos fechas o el ejercicio, y que el rango no esté al revés', () => {
    const base = filtrosIniciales('2026-11-30');
    expect(errorDeLosFiltros('corte', { ...base, corte: '' })).toMatch(/fecha de corte/);
    expect(errorDeLosFiltros('rango', { ...base, desde: '' })).toMatch(/dos fechas/);
    expect(errorDeLosFiltros('rango', { ...base, desde: '2026-12-01' })).toMatch(/no puede ser posterior/);
    expect(errorDeLosFiltros('ejercicio', { ...base, ejercicio: 0 })).toMatch(/ejercicio/);
    expect(errorDeLosFiltros('rango', base)).toBeNull();
    expect(errorDeLosFiltros('corte', base)).toBeNull();
    expect(errorDeLosFiltros('ejercicio', base)).toBeNull();
  });

  it('ofrece los ejercicios del más reciente al más antiguo', () => {
    const opciones = ejerciciosParaElegir(2026, 3);
    expect(opciones.map((o) => o.valor)).toEqual([2026, 2025, 2024]);
  });

  it('arma el encabezado impreso con el período y el rótulo del marco', () => {
    const filtros = filtrosIniciales('2026-11-30');
    expect(lineasDeImpresion('ejercicio', filtros, 'Preparados sobre base fiscal')).toEqual([
      'Ejercicio 2026',
      'Preparados sobre base fiscal',
    ]);
    expect(lineasDeImpresion('corte', filtros, null)).toHaveLength(1);
    expect(lineasDeImpresion('rango', filtros, null)[0]).toMatch(/^Del .* al /);
  });
});

describe('filas de las tablas', () => {
  it('una sección va con su total y sus rubros debajo', () => {
    const filas = filasDeSeccion(seccion('activo_corriente', ['caja', 'bancos']));
    expect(filas.map((f) => [f.clave, f.nivel])).toEqual([
      ['activo_corriente', 'seccion'],
      ['activo_corriente.caja', 'rubro'],
      ['activo_corriente.bancos', 'rubro'],
    ]);
  });

  it('un total aparte lleva los dos importes', () => {
    expect(filaDeTotal('t', 'Total', par)).toEqual({
      clave: 't',
      nombre: 'Total',
      actual: '10.00',
      anterior: '5.00',
      nivel: 'total',
    });
  });

  it('el estado de resultados intercala cada utilidad después de su sección, aunque lleguen separadas', () => {
    const filas = filasDeResultados(
      [seccion('impuesto'), seccion('ingresos'), seccion('costos'), seccion('gastos_de_operacion')],
      [utilidad('utilidad_neta'), utilidad('utilidad_de_operacion'), utilidad('utilidad_bruta')],
    );
    expect(filas.map((f) => f.clave)).toEqual([
      'ingresos',
      'costos',
      'utilidad_bruta',
      'gastos_de_operacion',
      'utilidad_de_operacion',
      'impuesto',
      'utilidad_neta',
    ]);
  });

  it('lo que no se conoce va al final', () => {
    const filas = filasDeResultados([seccion('raro'), seccion('ingresos')], []);
    expect(filas.map((f) => f.clave)).toEqual(['ingresos', 'raro']);
  });
});

describe('avisos de descuadre', () => {
  it('no dice nada si cuadra y, si no, dice qué no cuadra y qué hacer', () => {
    expect(avisoDeDescuadre(true, 'Algo.')).toBeNull();
    expect(avisoDeDescuadre(false, 'El activo no cuadra.')).toMatch(/^El activo no cuadra\. Revise/);
  });
});
