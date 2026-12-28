import { describe, expect, it } from 'vitest';
import { estadoDeLaLinea } from './partes-de-la-retencion.js';
import type { PorPagarDeUnaLiberacion } from './retencion.js';
import { lineaRetenida, ordenDeRetencion } from './retenciones.soporte.js';

const estado = (
  linea: Parameters<typeof lineaRetenida>[1] = {},
  { orden = {}, enDisputa = 0, devuelto = 0, conExcepcion = false, liberado = [] as PorPagarDeUnaLiberacion[] } = {},
) =>
  estadoDeLaLinea(lineaRetenida('noviembre', linea), {
    medida: { enDisputa, devuelto, avisos: [] },
    orden: ordenDeRetencion(orden),
    reglas: { conExcepcion },
    liberado,
  });

const autorizado = (autorizacionId: string, monto: number, propia = false) => ({ autorizacionId, monto, propia });

describe('las partes de una línea retenida', () => {
  it('separa lo que se puede pagar de lo que está en disputa', () => {
    expect(estado({}, { enDisputa: 10_000 })).toMatchObject({
      porPagar: 30_000,
      sinDisputa: { monto: 20_000, puedePagar: true, conExcepcion: false },
      liberada: { monto: 0, puedePagar: false },
    });
  });

  it('lo frenado no cuenta lo liberado, ni el que se paga todavía ni el ya pagado', () => {
    const liberado = [autorizado('a', 10_000)];
    expect(estado({}, { enDisputa: 10_000 }).frenado).toBe(10_000);
    expect(estado({}, { enDisputa: 10_000, liberado })).toMatchObject({ enDisputa: 10_000, frenado: 0 });
    const yaPagado = estado({ pagadoLiberado: 10_000 }, { enDisputa: 10_000 });
    expect(yaPagado).toMatchObject({ porPagar: 20_000, sinDisputa: { monto: 20_000 }, frenado: 0 });
  });

  it('lo liberado sirve hasta lo que está en disputa y no lo paga quien lo autorizó', () => {
    const autorizada = estado({}, { enDisputa: 10_000, liberado: [autorizado('a', 30_000, true)] });
    expect(autorizada.liberada).toMatchObject({ monto: 10_000, puedePagar: false, porQueNo: ['paga_quien_libero'] });
  });

  it('cada liberación va aparte: la propia no estorba a la que autorizó otra persona, y se llenan en orden', () => {
    const liberado = [autorizado('a', 4_000, true), autorizado('b', 5_000), autorizado('c', 9_000)];

    const dada = estado({}, { enDisputa: 10_000, liberado });

    expect(dada.liberada).toMatchObject({ monto: 10_000, puedePagar: true, porQueNo: [] });
    expect(dada.porLiberacion).toEqual([
      { autorizacionId: 'b', monto: 5_000 },
      { autorizacionId: 'c', monto: 5_000 },
    ]);
  });

  it('con una coincidencia no paga, salvo con excepción; quien autorizó el cambio, nunca', () => {
    const coincide = { coincidencias: ['aprobo_la_planilla'] };
    expect(estado(coincide).sinDisputa).toMatchObject({ puedePagar: false, porQueNo: ['aprobo_la_planilla'] });
    expect(estado(coincide, { conExcepcion: true }).sinDisputa).toMatchObject({ puedePagar: true, conExcepcion: true });
    const cambio = estado({ coincidencias: ['autorizo_el_cambio'] }, { conExcepcion: true });
    expect(cambio.sinDisputa.puedePagar).toBe(false);
  });

  it.each([
    {
      situacion: 'por_aclarar',
      impedimento: 'entrega_sin_decir',
      urgente: false,
      orden: { entregaOrdenada: 'no_lo_dice' as const },
    },
    { situacion: 'orden_por_error', impedimento: 'orden_por_error', urgente: true, orden: { porError: true } },
    { situacion: 'tras_el_cese', impedimento: 'tras_el_cese', urgente: true, linea: { trasElCese: true } },
    { situacion: null, impedimento: 'orden_por_completar', urgente: false, orden: { porCompletar: true } },
    {
      situacion: 'por_aclarar',
      impedimento: 'destino_no_deja_pagar',
      urgente: false,
      orden: { destino: 'no_lo_dice' },
    },
    {
      situacion: null,
      impedimento: 'destino_no_deja_pagar',
      urgente: false,
      orden: { destino: 'devolver_al_trabajador' },
    },
  ])('impide con $impedimento', ({ situacion, impedimento, urgente, orden = {}, linea = {} }) => {
    expect(estado(linea, { orden })).toMatchObject({ situacion, impedimento, urgente });
  });

  it('con la devolución ya pedida deja de urgir', () => {
    expect(estado({ trasElCese: true }, { devuelto: 10000 })).toMatchObject({ urgente: false });
  });
});
