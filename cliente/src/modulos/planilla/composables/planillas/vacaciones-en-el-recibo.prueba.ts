import { createPinia, setActivePinia } from 'pinia';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import type { Recibo } from '../../servicios/planillas.api';
import {
  detallesDeVacaciones,
  esReciboDeComplemento,
  fechasDelRecibo,
  etiquetaDeLaConstancia,
  etiquetasDeConstancia,
  idDeLaConstancia,
} from './vacaciones-en-el-recibo';

const linea = { id: 'l', naturaleza: 'vacaciones_gozadas', novedadId: 'g', cantidad: '17.00', valor: '129.4222' };
const recibos = [{ trabajadorId: 't', lineas: [linea] }] as unknown as Recibo[];
const goce = { id: 'g', fecha: '2027-03-01', diasHabiles: '15.00' } as Novedad;

beforeEach(() => setActivePinia(createPinia()));

describe('las vacaciones en el recibo', () => {
  it('explica los días pagados y los de trabajo', () => {
    const detalle = detallesDeVacaciones(recibos, [goce]).l;
    expect(detalle).toContain('129.42');
    expect(detalle).toContain('de trabajo');
  });

  it('sin montos solo dice los días', () => {
    const sinValor = [{ trabajadorId: 't', lineas: [{ ...linea, valor: null }] }] as unknown as Recibo[];
    expect(detallesDeVacaciones(sinValor, [goce]).l).not.toContain('×');
  });

  it('con dos recibos de la misma persona, cada uno pide la constancia de su goce', () => {
    const segundo = { trabajadorId: 't', lineas: [{ ...linea, id: 'l2', novedadId: 'g2' }] } as unknown as Recibo;
    expect(idDeLaConstancia('vacaciones', recibos[0])).toBe('g');
    expect(idDeLaConstancia('vacaciones', segundo)).toBe('g2');
  });

  it('en un finiquito la constancia es de la persona, y sin recibo se piden todas', () => {
    expect(idDeLaConstancia('finiquito', recibos[0])).toBe('t');
    expect(idDeLaConstancia('vacaciones')).toBeUndefined();
    expect(idDeLaConstancia('finiquito')).toBeUndefined();
  });
});

describe('el recibo del complemento', () => {
  const complemento = { ...linea, id: 'c', cantidad: null, valor: null };
  const recibo = { trabajadorId: 't', periodoDesde: '2027-03-01', lineas: [complemento] } as unknown as Recibo;

  it('se distingue del que paga días y no inventa fechas ni cuenta de días', () => {
    expect(esReciboDeComplemento(recibo)).toBe(true);
    expect(esReciboDeComplemento(recibos[0]!)).toBe(false);
    expect(fechasDelRecibo(recibo)).toBeNull();
    expect(detallesDeVacaciones([recibo], [goce]).c).toContain('Lo que faltaba a sus 15 días de vacaciones');
  });

  it('su constancia es la del goce', () => {
    expect(idDeLaConstancia('vacaciones', recibo)).toBe('g');
  });
});

describe('los botones de constancia', () => {
  const recibo = { id: 'r', trabajadorId: 't', nombreDelTrabajador: 'Ana', lineas: [linea] } as unknown as Recibo;
  const conDias = { ...goce, cantidad: '17.00' } as Novedad;

  it('un recibo de vacaciones sin goce no pide las de todos', () => {
    const sinGoce = { ...recibo, lineas: [] } as unknown as Recibo;
    expect(idDeLaConstancia('vacaciones', sinGoce)).toBeNull();
  });

  it('dicen qué constancia, de quién y de qué fechas', () => {
    expect(etiquetaDeLaConstancia(recibo, conDias, true)).toBe(
      `Constancia de vacaciones de Ana, del ${formatearFecha('2027-03-01')} al ${formatearFecha('2027-03-17')}`,
    );
    expect(etiquetaDeLaConstancia(recibo, undefined, false)).toBe('Constancia de liquidación de Ana');
    expect(etiquetasDeConstancia([recibo], [conDias], true).r).toContain('Constancia de vacaciones');
  });
});

describe('las fechas y la bonificación de un goce en la planilla', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const linea = (cambios: Record<string, unknown>) =>
    ({ id: 'l', naturaleza: 'vacaciones_gozadas', novedadId: 'n', cantidad: '17', fecha: null, ...cambios }) as never;
  const recibo = { periodoDesde: '2027-01-04', lineas: [linea({})] } as never;

  it('el recibo va del primer al último día del goce', () => {
    expect(fechasDelRecibo(recibo)).toEqual({ desde: '2027-01-04', hasta: '2027-01-20' });
    expect(fechasDelRecibo({ periodoDesde: '2027-01-31', lineas: [] } as never)).toBeNull();
  });

  it('la bonificación dice sus días y su mes, no «del día»', () => {
    const bonificacion = linea({
      id: 'b',
      naturaleza: 'bonificacion_incentivo',
      novedadId: null,
      fecha: '2027-01-04',
    });

    const detalles = detallesDeVacaciones([{ lineas: [bonificacion] } as never], []);

    expect(detalles).toEqual({ b: '17 días de vacaciones de enero 2027' });
  });
});
