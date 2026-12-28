import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDePlanilla } from './datos-de-planilla.js';
import {
  PlanillaConPagos,
  PlanillaInvalida,
  PlanillaNoAprobada,
  PlanillaNoCalculada,
  PlanillaNoEditable,
} from './errores-de-planilla.js';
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

const ELLA = { usuarioId: 'u1', en: new Date('2026-01-19T10:00:00Z') };
const TOTALES = {
  totalDevengado: '550.00',
  totalDescuentos: '0.00',
  totalNeto: '550.00',
  totalAportes: '58.85',
  totalProvisiones: '45.82',
};
const DECISION = { aprobadaPorLaMismaPersona: false, motivoBajoMinimo: null, motivoSinDocumento: null };

describe('Planilla: de borrador a anulada', () => {
  const calculada = () => {
    const planilla = Planilla.crear(empresaId, { datos: datos(), numeracion });
    planilla.marcarCalculada(ELLA, TOTALES);
    return planilla;
  };

  it('al calcular guarda los totales y a quien calculó; recalcular se permite', () => {
    const planilla = calculada();
    planilla.marcarCalculada({ ...ELLA, usuarioId: 'u2' }, TOTALES);

    expect(planilla.instantanea()).toMatchObject({ estado: 'calculada', totalNeto: '550.00', calculadaPor: 'u2' });
  });

  it('volver a borrador pone los totales en cero y quita al responsable', () => {
    const planilla = calculada();
    planilla.volverABorrador();

    expect(planilla.instantanea()).toMatchObject({ estado: 'borrador', totalNeto: '0.00', calculadaPor: null });
    expect(() => planilla.volverABorrador()).toThrow(PlanillaNoCalculada);
  });

  it('un ajuste cambia los totales y el responsable, sin mover cuándo se calculó', () => {
    const planilla = calculada();
    const calculadaEn = planilla.instantanea().calculadaEn;
    planilla.registrarAjuste({ usuarioId: 'u3', en: new Date('2030-01-01') }, { ...TOTALES, totalNeto: '700.00' });

    expect(planilla.instantanea()).toMatchObject({ totalNeto: '700.00', calculadaPor: 'u3', calculadaEn });
  });

  it('aprobar guarda quién y cuándo, y solo se aprueba una calculada', () => {
    const planilla = calculada();
    planilla.aprobar({ ...ELLA, usuarioId: 'u9' }, DECISION);

    expect(planilla.instantanea()).toMatchObject({ estado: 'aprobada', aprobadaPor: 'u9', aprobadaEn: ELLA.en });
    expect(() => planilla.aprobar(ELLA, DECISION)).toThrow(PlanillaNoCalculada);
  });

  it('anular guarda la fecha y el motivo; una calculada no se anula y una pagada tampoco', () => {
    const planilla = calculada();
    expect(() => planilla.anular(ELLA, { fecha: '2026-01-20', motivo: 'Error' })).toThrow(PlanillaNoAprobada);

    planilla.aprobar(ELLA, DECISION);
    planilla.anular(ELLA, { fecha: '2026-01-20', motivo: 'Grupo equivocado' });
    expect(planilla.instantanea()).toMatchObject({
      estado: 'anulada',
      fechaDeAnulacion: '2026-01-20',
      motivoDeAnulacion: 'Grupo equivocado',
    });

    const pagada = Planilla.reconstruir({ ...calculada().instantanea(), estado: 'pagada' });
    expect(() => pagada.anular(ELLA, { fecha: '2026-01-20', motivo: 'Error' })).toThrow(PlanillaConPagos);
  });

  it('la complementaria solo completa una ordinaria aprobada, en borrador y con su propia numeración', () => {
    const ordinaria = calculada();
    const sinAprobar = () =>
      Planilla.crearComplementaria(ordinaria.instantanea(), { numeracion, fechaDePago: '2026-01-25' });
    expect(sinAprobar).toThrow(PlanillaInvalida);

    ordinaria.aprobar(ELLA, DECISION);
    const complementaria = Planilla.crearComplementaria(ordinaria.instantanea(), {
      numeracion: { numero: 2, anio: 2026 },
      fechaDePago: '2026-01-25',
    }).instantanea();

    expect(complementaria).toMatchObject({
      tipo: 'complementaria',
      estado: 'borrador',
      complementaA: ordinaria.id.valor,
      desde: '2026-01-12',
      numero: 2,
    });
  });
});
