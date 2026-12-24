import { describe, expect, it } from 'vitest';
import type { EstadoDeLaLinea, Parte } from './partes-de-la-retencion.js';
import { prepararPago, type LineaElegida } from './preparar-pago-de-retencion.js';
import { lineaRetenida } from './retenciones.soporte.js';

const parte = (cambios: Partial<Parte> = {}): Parte => ({
  monto: 30_000,
  puedePagar: true,
  porQueNo: [],
  conExcepcion: false,
  ...cambios,
});

const elegida = (
  estado: Partial<EstadoDeLaLinea> = {},
  cambios: Partial<LineaElegida> & { descuentoId?: string } = {},
): LineaElegida => {
  const { descuentoId = 'comun', ...resto } = cambios;
  return {
    linea: lineaRetenida('octubre', { descuentoId, coincidencias: estado.sinDisputa?.porQueNo ?? [] }),
    estado: {
      devuelto: 0,
      enDisputa: 0,
      pagado: 0,
      porPagar: 30_000,
      sinDisputa: parte(),
      liberada: parte({ monto: 0 }),
      situacion: null,
      urgente: false,
      impedimento: null,
      ...estado,
    },
    beneficiarioId: 'juzgado',
    localidadId: 'finca',
    grupoDePagoId: 'campo',
    ...resto,
  };
};

const SIN_MOTIVO = { motivo: null, sinExcepcion: false };
const preparar = (lineas: LineaElegida[], datos = SIN_MOTIVO as { motivo: string | null; sinExcepcion: boolean }) =>
  prepararPago(lineas, datos);

describe('qué se paga', () => {
  it('solo lo que no está en disputa, con la disputa del momento en el renglón', () => {
    const pago = preparar([elegida({ enDisputa: 40_000, sinDisputa: parte({ monto: 30_000 }) })]);

    expect(pago).toMatchObject({ montoCentavos: 30_000, separacion: 'cumplida', coincidencias: [] });
    expect(pago.renglones[0]).toMatchObject({ montoCentavos: 30_000, enDisputaCentavos: 40_000 });
  });

  it('quien intervino pide motivo, y las coincidencias quedan en su orden', () => {
    const linea = elegida({ sinDisputa: parte({ porQueNo: ['aprobo_la_planilla', 'registro_la_orden'] }) });

    expect(() => preparar([linea])).toThrow(expect.objectContaining({ codigo: 'falta_motivo_de_separacion' }));
    expect(preparar([linea], { motivo: ' No hay otra persona ', sinExcepcion: false })).toMatchObject({
      separacion: 'excepcion',
      motivoDeSeparacion: 'No hay otra persona',
      coincidencias: ['registro_la_orden', 'aprobo_la_planilla'],
    });
  });

  it('sin poder pagar dice por qué, y con aprobaciones de Bancos que no hay excepción', () => {
    const sinPoder = elegida({ sinDisputa: parte({ puedePagar: false, porQueNo: ['no_consta'] }) });

    expect(() => preparar([sinPoder])).toThrow(/No consta quién/);
    expect(() => preparar([sinPoder], { motivo: null, sinExcepcion: true })).toThrow(/no hay excepción/);
  });

  it.each([
    [{ impedimento: 'orden_por_completar' as const }, 'orden_por_completar'],
    [{ impedimento: 'entrega_sin_decir' as const }, 'entrega_no_lo_dice'],
    [{ impedimento: 'orden_por_error' as const }, 'orden_por_error'],
    [{ impedimento: 'destino_no_deja_pagar' as const }, 'destino_no_deja_pagar'],
    [{ sinDisputa: parte({ monto: 0 }) }, 'ya_no_esta_en_disputa'],
  ])('no paga con %o', (estado, codigo) => {
    expect(() => preparar([elegida(estado)])).toThrow(expect.objectContaining({ codigo }));
  });

  it('una línea sin beneficiario no se paga', () => {
    expect(() => preparar([elegida({}, { beneficiarioId: null })])).toThrow(
      expect.objectContaining({ codigo: 'retencion_sin_beneficiario' }),
    );
  });

  it('no mezcla beneficiarios ni dos órdenes de embargo', () => {
    const invalido = expect.objectContaining({ codigo: 'pago_de_retencion_invalido' });

    expect(() => preparar([elegida(), elegida({}, { beneficiarioId: 'otro' })])).toThrow(invalido);
    expect(() => preparar([elegida(), elegida({}, { descuentoId: 'alimentos' })])).toThrow(invalido);
  });
});
