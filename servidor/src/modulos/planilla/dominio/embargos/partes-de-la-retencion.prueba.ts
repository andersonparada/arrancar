import { describe, expect, it } from 'vitest';
import { estadoDeLaLinea } from './partes-de-la-retencion.js';
import { lineaRetenida, ordenDeRetencion } from './retenciones.soporte.js';

const estado = (
  linea: Parameters<typeof lineaRetenida>[1] = {},
  { orden = {}, enDisputa = 0, devuelto = 0, conExcepcion = false } = {},
) =>
  estadoDeLaLinea(lineaRetenida('noviembre', linea), {
    medida: { enDisputa, devuelto, avisos: [] },
    orden: ordenDeRetencion(orden),
    reglas: { conExcepcion },
  });

describe('las partes de una línea retenida', () => {
  it('separa lo que se puede pagar de lo que está en disputa', () => {
    expect(estado({}, { enDisputa: 10_000 })).toMatchObject({
      porPagar: 30_000,
      sinDisputa: { monto: 20_000, puedePagar: true, conExcepcion: false },
      liberada: { monto: 0, puedePagar: false },
    });
  });

  it('lo liberado sirve hasta lo que está en disputa y no lo paga quien lo autorizó', () => {
    const autorizada = estado({ liberable: 30_000, autorizoLaLiberacion: true }, { enDisputa: 10_000 });
    expect(autorizada.liberada).toMatchObject({ monto: 10_000, puedePagar: false, porQueNo: ['paga_quien_libero'] });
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
      situacion: null,
      impedimento: 'destino_no_deja_pagar',
      urgente: false,
      orden: { destino: 'devolver_al_trabajador' },
    },
  ])('impide con $impedimento', ({ situacion, impedimento, urgente, orden = {}, linea = {} }) => {
    expect(estado(linea, { orden })).toMatchObject({ situacion, impedimento, urgente });
  });
});
