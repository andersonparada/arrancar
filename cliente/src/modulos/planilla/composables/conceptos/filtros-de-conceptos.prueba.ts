import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import { SIN_FILTROS, filtrarConceptos, ordenSugerido, ordenarConceptos } from './filtros-de-conceptos';

const hecho = (campos: Partial<Concepto>): Concepto => ({ activo: true, ordenEnRecibo: 0, ...campos }) as Concepto;

const sueldo = hecho({ id: '1', codigo: 'SUELDO', nombre: 'Sueldo ordinario', tipo: 'ingreso', ordenEnRecibo: 10 });
const bono = hecho({ id: '2', codigo: 'BONO', nombre: 'Bonificación', tipo: 'ingreso', ordenEnRecibo: 5 });
const igss = hecho({ id: '3', codigo: 'IGSS', nombre: 'Cuota laboral', tipo: 'descuento', ordenEnRecibo: 1 });
const viejo = hecho({ id: '4', codigo: 'VIEJO', nombre: 'Concepto viejo', tipo: 'ingreso', activo: false });

describe('filtros de conceptos', () => {
  it('sin filtros oculta los inactivos', () => {
    expect(filtrarConceptos([sueldo, viejo], SIN_FILTROS)).toEqual([sueldo]);
    expect(filtrarConceptos([sueldo, viejo], { ...SIN_FILTROS, conInactivos: true })).toHaveLength(2);
  });

  it('busca por código o nombre sin importar mayúsculas ni tildes', () => {
    expect(filtrarConceptos([sueldo, bono], { ...SIN_FILTROS, texto: 'bonificacion' })).toEqual([bono]);
    expect(filtrarConceptos([sueldo, bono], { ...SIN_FILTROS, texto: 'sue' })).toEqual([sueldo]);
  });

  it('filtra por tipo', () => {
    expect(filtrarConceptos([sueldo, igss], { ...SIN_FILTROS, tipo: 'descuento' })).toEqual([igss]);
  });
});

describe('orden de conceptos', () => {
  it('primero los ingresos, luego los descuentos, y dentro de cada tipo por su orden en el recibo', () => {
    expect(ordenarConceptos([igss, sueldo, bono]).map((c) => c.codigo)).toEqual(['BONO', 'SUELDO', 'IGSS']);
  });

  it('el orden sugerido sigue al último, de diez en diez', () => {
    expect(ordenSugerido([sueldo, igss])).toBe(20);
    expect(ordenSugerido([])).toBe(10);
  });
});
