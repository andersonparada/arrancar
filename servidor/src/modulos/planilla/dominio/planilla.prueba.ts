import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDePlanilla } from './datos-de-planilla.js';
import { PlanillaInvalida, PlanillaNoEditable } from './errores-de-planilla.js';
import { Planilla } from './planilla.js';

const empresaId = Identificador.nuevo<'Empresa'>();
const numeracion = { numero: 1, anio: 2026 };

const datos = (cambios: Partial<DatosDePlanilla> = {}): DatosDePlanilla => ({
  grupoDePagoId: 'a'.repeat(8) + '-0000-4000-8000-000000000000',
  tipo: 'ordinaria',
  complementaA: null,
  desde: '2026-01-12',
  hasta: '2026-01-18',
  fechaDePago: '2026-01-18',
  fechaDeDevengo: '2026-01-18',
  mesDeSeguridadSocial: '2026-01-01',
  localidadId: null,
  ...cambios,
});

describe('Planilla', () => {
  it('nace en borrador, con totales en cero y su numeración', () => {
    const planilla = Planilla.crear(empresaId, { datos: datos(), numeracion }).instantanea();

    expect(planilla.estado).toBe('borrador');
    expect(planilla.totalNeto).toBe('0.00');
    expect(planilla.numero).toBe(1);
    expect(planilla.aprobadaPorLaMismaPersona).toBe(false);
  });

  it.each([
    ['fechas que no existen', { desde: '2026-02-30' }],
    ['un período al revés', { desde: '2026-01-19', hasta: '2026-01-18' }],
    ['más de 31 días', { desde: '2026-01-01', hasta: '2026-02-05' }],
    ['un mes de IGSS que no es primer día', { mesDeSeguridadSocial: '2026-01-15' }],
    ['un tipo reservado para la fase 2', { tipo: 'aguinaldo' as const }],
    ['una complementaria sin la planilla que completa', { tipo: 'complementaria' as const }],
    ['una ordinaria que dice completar otra', { complementaA: 'b'.repeat(8) + '-0000-4000-8000-000000000000' }],
  ])('rechaza %s', (_caso, cambios) => {
    expect(() => Planilla.crear(empresaId, { datos: datos(cambios), numeracion })).toThrow(PlanillaInvalida);
  });

  it('solo un borrador se descarta', () => {
    const borrador = Planilla.crear(empresaId, { datos: datos(), numeracion });
    expect(() => borrador.exigirBorrador()).not.toThrow();

    const aprobada = Planilla.reconstruir({ ...borrador.instantanea(), estado: 'aprobada' });
    expect(() => aprobada.exigirBorrador()).toThrow(PlanillaNoEditable);
  });
});
