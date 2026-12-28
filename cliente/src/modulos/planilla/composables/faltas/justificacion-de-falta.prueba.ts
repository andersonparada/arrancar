import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import type { Planilla } from '../../servicios/planillas.api';
import {
  datosDeLaJustificacion,
  faltasPorJustificar,
  faltasPorPersona,
  fechaConDias,
  loQueSigue,
  loQueVaAPasar,
  planDeJustificacion,
} from './justificacion-de-falta';

const falta = (cambios: Partial<Novedad> = {}): Novedad => ({
  id: 'f1',
  trabajadorId: 't1',
  localidadId: 'l1',
  grupoDePagoId: 'g1',
  fecha: '2026-12-15',
  clase: 'ausencia',
  motivoDeAusencia: 'injustificada',
  conceptoId: null,
  cantidad: '1.00',
  monto: null,
  origen: 'manual',
  moduloDeOrigen: null,
  planillaId: null,
  estado: 'vigente',
  observaciones: null,
  ...cambios,
});

const planilla = (estado: Planilla['estado']) => ({ id: 'p1', numero: 11, anio: 2026, estado }) as Planilla;
const PUEDE = { puedeDevolver: true };

beforeEach(() => setActivePinia(createPinia()));

describe('qué faltas piden justificarse', () => {
  it('las injustificadas vigentes, las recientes primero', () => {
    const otras = [
      falta(),
      falta({ id: 'f2', fecha: '2026-12-16' }),
      falta({ id: 'f3', estado: 'anulada' }),
      falta({ id: 'f4', clase: 'dias', motivoDeAusencia: null }),
    ];

    expect(faltasPorJustificar(otras).map(({ id }) => id)).toEqual(['f2', 'f1']);
  });

  it('no la que ya tiene un permiso en su fecha; sí la de otra persona', () => {
    const lista = [
      falta(),
      falta({ id: 'p', motivoDeAusencia: 'permiso_sin_goce' }),
      falta({ id: 'f2', trabajadorId: 't2' }),
    ];

    expect(faltasPorJustificar(lista).map(({ id }) => id)).toEqual(['f2']);
    expect(Object.keys(faltasPorPersona(lista))).toEqual(['t2']);
  });

  it('anota el permiso en la misma fecha y con los mismos días', () => {
    expect(datosDeLaJustificacion(falta({ cantidad: '4.00' }), 'permiso_con_goce')).toEqual({
      trabajadorId: 't1',
      fecha: '2026-12-15',
      clase: 'ausencia',
      motivoDeAusencia: 'permiso_con_goce',
      cantidad: '4.00',
    });
    expect(fechaConDias(falta())).toBe('15/12/2026');
    expect(fechaConDias(falta({ cantidad: '4.00' }))).toContain('días');
  });
});

describe('el plan según la planilla que tomó la falta', () => {
  it('sin planilla, se anula la falta y queda el permiso', () => {
    const plan = planDeJustificacion(falta(), { planilla: null, ...PUEDE });

    expect(plan).toEqual({ caso: 'sin_planilla', anular: true, impedimento: null });
    expect(loQueVaAPasar(plan, null)).toContain('La falta se anula');
    expect(loQueSigue(plan, null)).toContain('complementaria');
  });

  it.each(['aprobada', 'pagada'] as const)('%s: no se anula y se paga en una complementaria', (estado) => {
    const tomada = falta({ planillaId: 'p1' });
    const plan = planDeJustificacion(tomada, { planilla: planilla(estado), ...PUEDE });

    expect(plan).toEqual({ caso: 'cerrada', anular: false, impedimento: null });
    expect(loQueVaAPasar(plan, planilla(estado))).toContain('planilla complementaria');
  });

  it('calculada: vuelve a borrador; sin permiso para devolverla, se dice', () => {
    const tomada = falta({ planillaId: 'p1' });
    const datos = { planilla: planilla('calculada') };

    expect(planDeJustificacion(tomada, { ...datos, ...PUEDE })).toMatchObject({ caso: 'calculada', anular: true });
    expect(planDeJustificacion(tomada, { ...datos, puedeDevolver: false }).impedimento).toBe('sin_permiso_de_devolver');
  });

  it('si no se puede leer la planilla, no se anula nada', () => {
    const plan = planDeJustificacion(falta({ planillaId: 'p1' }), { planilla: null, ...PUEDE });

    expect(plan).toMatchObject({ caso: 'cerrada', anular: false });
  });

  it('la de El día sin planilla aprobada se cambia allí; la ya pagada se justifica', () => {
    const delDia = falta({ origen: 'dia_de_cuadrilla' });

    expect(planDeJustificacion(delDia, { planilla: null, ...PUEDE }).impedimento).toBe('corregir_en_el_dia');
    const pagada = planDeJustificacion({ ...delDia, planillaId: 'p1' }, { planilla: planilla('pagada'), ...PUEDE });
    expect(pagada.impedimento).toBeNull();
  });
});
