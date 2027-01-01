import { describe, expect, it } from 'vitest';
import { ReglaDeAnticipoDePlanillaPagado } from '../../../dominio/hechos/reglas/planilla-anticipos.js';
import type {
  CancelacionPlanificada,
  ContextoDeReglas,
  EventoParaRegla,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import { partidaPorLaApertura } from './salida-de-la-apertura.js';

const contexto = {
  fechaDeInicio: '2026-06-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: new Date('2026-07-15T18:00:00Z'),
} as ContextoDeReglas;

const alta = (estado: EventoConEstado['estado'], datos: object = {}): EventoConEstado => ({
  estado,
  evento: {
    id: 'e1',
    nombre: 'planilla.anticipo_pagado',
    version: 1,
    ocurridoEn: new Date('2026-05-10T18:00:00Z'),
    datos: {
      descuentoId: 'd',
      terceroId: 't',
      montoCentavos: 50_000,
      forma: 'efectivo_sin_banco',
      fecha: '2026-05-10',
      ...datos,
    },
  },
});

const salida = { accesoria: true } as never;
const plan = {
  fechaDelHecho: '2026-07-15',
  siLoRecogioLaApertura: {
    alta: { evento: 'planilla.anticipo_pagado', llave: 'descuentoId', valor: 'd' },
    salida: { partida: salida },
  },
} as unknown as CancelacionPlanificada;

/** La anulación llega antes del armado vigente, salvo que se diga otra hora. */
function cancelar(registrada: EventoConEstado, { tardia = false, cuando = '2026-07-01T18:00:00Z' } = {}) {
  const evento = { id: 'e2', nombre: 'planilla.anticipo_anulado', ocurridoEn: new Date(cuando) } as EventoParaRegla;
  const dependencias = {
    origenes: { partidaAnuladaEn: async () => (tardia ? new Date('2026-06-15T18:00:00Z') : null) },
    pendientes: { conDato: async () => [registrada] },
    catalogo: { de: () => new ReglaDeAnticipoDePlanillaPagado() },
  } as unknown as Parameters<typeof partidaPorLaApertura>[0];
  return partidaPorLaApertura(dependencias, { plan, contexto, deshechas: 0, evento });
}

describe('cancelar un alta que recogió la apertura (§37.31, 3)', () => {
  it('cuenta la que ya quedó anterior al inicio y la que todavía no tiene hecho', async () => {
    expect(await cancelar(alta('anterior_al_inicio'))).toBe(salida);
    expect(await cancelar(alta(null))).toBe(salida);
    expect(await cancelar(alta('pendiente'))).toBe(salida);
  });

  it('no hace nada con la que se registró tarde, salvo que se anule después del armado vigente', async () => {
    const registrada = alta('anterior_al_inicio');

    expect(await cancelar(registrada, { tardia: true })).toBeNull();
    expect(await cancelar(registrada, { tardia: true, cuando: '2026-07-20T18:00:00Z' })).toBe(salida);
  });

  it('no hace nada si el alta quedó sin partida', async () => {
    expect(await cancelar(alta('sin_partida'))).toBeNull();
  });

  it.each([
    ['con error', alta('con_error')],
    ['que no se puede evaluar', alta(null, { forma: 'transferencia' })],
    ['que sí llevará partida', alta(null, { fecha: '2026-06-20' })],
  ])('espera con un alta %s', async (_, registrada) => {
    await expect(cancelar(registrada)).rejects.toMatchObject({ codigo: 'alta_por_contabilizar' });
  });
});
