import { describe, expect, it } from 'vitest';
import { asuetoDe, diasEn, JORNAL_2027 } from './dia-de-descanso.soporte.js';
import {
  asignadoDe,
  codigosDeAviso,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { ComplementoAlMinimo, CondicionDeCalculo, EntradaDeCalculo } from './entrada.js';

const SEMANA_DEL_28 = { desde: '2026-12-28', hasta: '2027-01-03' };
const JORNAL_2026: CondicionDeCalculo = { ...JORNAL_2027, salarioBase: 11_921 };
const PRIMERO_DE_ENERO = asuetoDe('2027-01-01', { minimoDiario: 12_636 });

/** Semana anterior a Q119.21; en la del 28: tres días, medio día y medio asueto el 31, asueto el 1 y el sábado. */
function entrada(complemento: ComplementoAlMinimo = 'todos', jornada: Partial<CondicionDeCalculo> = {}) {
  const base = entradaDeJornalero({
    periodo: SEMANA_DEL_28,
    fechaAncla: SEMANA_DEL_28.desde,
    tramos: [
      tramoDe({ desde: '2026-12-28', hasta: '2026-12-31' }, { ...JORNAL_2026, ...jornada }, [asignadoDe('jornal')]),
      tramoDe({ desde: '2027-01-01', hasta: '2027-01-03' }, { ...JORNAL_2027, ...jornada }, [asignadoDe('jornal')]),
    ],
    novedades: [
      ...diasEn('2026-12-28', '2026-12-29', '2026-12-30', '2027-01-02'),
      novedadDe({ fecha: '2026-12-31', cantidad: '0.50' }),
    ],
    novedadesPrevias: diasEn('2026-12-21', '2026-12-22', '2026-12-23', '2026-12-26'),
    asuetos: [asuetoDe('2026-12-31', { medioDia: true, minimoDiario: 11_921 }), PRIMERO_DE_ENERO],
  });
  return { ...base, configuracion: { ...base.configuracion, complementoAlMinimo: complemento } } as EntradaDeCalculo;
}

const lineaDelPrimero = (datos: EntradaDeCalculo) =>
  reciboDe(datos).lineas.filter(({ codigo }) => codigo === 'ASUETO')[1];

/** PL-DESC-a, punto 1b: el asueto nunca bajo el mínimo de su fecha. */
describe('asueto nunca bajo el mínimo de su fecha (§24)', () => {
  it('el 1 de enero de 2027 con promedio de Q119.21 se paga a Q126.36 y se avisa', () => {
    const recibo = reciboDe(entrada());

    expect(lineaDelPrimero(entrada())).toMatchObject({ monto: 12_636, base: 12_636 });
    expect(recibo.avisos).toContainEqual({ codigo: 'asueto_al_minimo', detalle: '2027-01-01' });
  });

  it('el séptimo de la semana del 28-12-2026 es Q121.60, sumando montos ya redondeados', () => {
    expect(montoDe(reciboDe(entrada()), 'SEPTIMO')).toBe(12_160);
  });

  it('con el complemento apagado no se sube: Q119.21, séptimo de Q120.40 y aviso', () => {
    const recibo = reciboDe(entrada('apagado'));

    expect(lineaDelPrimero(entrada('apagado'))?.monto).toBe(11_921);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_040);
    expect(recibo.avisos).toContainEqual({ codigo: 'asueto_bajo_el_minimo', detalle: '2027-01-01' });
  });

  it('solo tareas y horas: a quien va por día no lo cubre y solo se avisa', () => {
    expect(codigosDeAviso(reciboDe(entrada('destajo_y_horas')))).toContain('asueto_bajo_el_minimo');
  });

  it('con jornada parcial de 22 horas el piso es la mitad del mínimo y no toca el promedio', () => {
    const parcial = entrada('todos', { jornada: 'parcial', horasSemanales: '22' });

    expect(lineaDelPrimero(parcial)?.monto).toBe(11_921);
    expect(codigosDeAviso(reciboDe(parcial))).not.toContain('asueto_al_minimo');
  });

  it('sin mínimo cargado para la fecha no se adivina y se avisa', () => {
    const datos = { ...entrada(), asuetos: [{ ...PRIMERO_DE_ENERO, minimoDiario: null }] };
    const recibo = reciboDe(datos);

    expect(montoDe(recibo, 'ASUETO')).toBe(11_921);
    expect(recibo.avisos).toContainEqual({ codigo: 'sin_minimo_para_la_fecha', detalle: '2027-01-01' });
  });
});
