import { describe, expect, it } from 'vitest';
import { configuracionPorOmision } from '../../pruebas/dobles-de-retenciones.soporte.js';
import {
  AVISO_DE_FALTA_PAGAR,
  AVISO_DE_POSIBLE_PAGO_DOBLE,
  AVISO_DE_RETENCION_SIN_CONSTANCIA,
  avisosDelIsr,
} from './avisos-del-isr.js';
import {
  isrMensualDelPeriodo,
  type DocumentoParaElIsr,
  type EstadoDeLaRetencionDeIsr,
} from './clasificacion-del-isr.js';

let consecutivo = 0;

const factura = (base: number, cambios: Partial<DocumentoParaElIsr> = {}): DocumentoParaElIsr => {
  consecutivo += 1;
  return {
    id: `f-${consecutivo}`,
    tipo: 'factura',
    tipoDte: 'FACT',
    fecha: '2026-11-10',
    serie: 'A',
    numero: String(consecutivo),
    nombre: 'Cliente',
    base,
    exentoDeIva: 0,
    afectada: null,
    ...cambios,
  };
};

const calcular = (documentos: DocumentoParaElIsr[], retenciones: Array<[string, EstadoDeLaRetencionDeIsr]> = []) =>
  isrMensualDelPeriodo({
    documentos,
    retenciones: new Map(retenciones),
    configuracion: configuracionPorOmision(),
  });

describe('ISR mensual del opcional simplificado', () => {
  it('la factura con retención y base sobre el mínimo es sujeta a retención; la demás, pago directo', () => {
    const retenida = factura(1_000_000);
    const sinRetencion = factura(1_000_000);
    const bajoElMinimo = factura(200_000);

    const isr = calcular(
      [retenida, sinRetencion, bajoElMinimo],
      [
        [retenida.id, 'con_constancia'],
        [bajoElMinimo.id, 'esperada'],
      ],
    );

    expect(isr.filas.map((f) => f.clasificacion)).toEqual(['sujeta_a_retencion', 'pago_directo', 'pago_directo']);
    expect(isr.rentasConRetencion).toBe(1_000_000);
    expect(isr.rentasDePagoDirecto).toBe(1_200_000);
    expect(isr.rentasTotales).toBe(2_200_000);
  });

  it('una retención esperada o informada, aunque no tenga constancia, ya la hace sujeta a retención', () => {
    const esperada = factura(1_000_000);
    const informada = factura(1_000_000);

    const isr = calcular(
      [esperada, informada],
      [
        [esperada.id, 'esperada'],
        [informada.id, 'informada'],
      ],
    );

    expect(isr.filas.every((f) => f.clasificacion === 'sujeta_a_retencion')).toBe(true);
    expect(isr.impuestoDelPagoDirecto).toBe(0);
  });

  it('el impuesto del pago directo es 5 % hasta Q30,000 y 7 % del excedente, sobre el total del mes', () => {
    const isr = calcular([factura(2_000_000), factura(2_000_000)]);

    // Q40,000: 5 % de Q30,000 = Q1,500 y 7 % de Q10,000 = Q700.
    expect(isr.impuestoDelPagoDirecto).toBe(220_000);
  });

  it('la nota de crédito sigue a la factura que corrige y resta del mes', () => {
    const retenida = factura(1_000_000);
    const nota = factura(-100_000, {
      tipo: 'nota_de_credito',
      tipoDte: 'NCRE',
      afectada: { id: retenida.id, base: 1_000_000 },
    });
    const notaSobreOtroMes = factura(-50_000, {
      tipo: 'nota_de_credito',
      tipoDte: 'NCRE',
      afectada: { id: 'de-otro-mes', base: 1_000_000 },
    });

    const isr = calcular(
      [retenida, nota, notaSobreOtroMes],
      [
        [retenida.id, 'con_constancia'],
        ['de-otro-mes', 'esperada'],
      ],
    );

    expect(isr.filas.map((f) => f.clasificacion)).toEqual([
      'sujeta_a_retencion',
      'sujeta_a_retencion',
      'sujeta_a_retencion',
    ]);
    expect(isr.rentasConRetencion).toBe(850_000);
  });

  it('una nota sobre una factura del sistema anterior va a pago directo y nunca baja el impuesto de cero', () => {
    const nota = factura(-100_000, { tipo: 'nota_de_credito', tipoDte: 'NCRE' });

    const isr = calcular([nota]);

    expect(isr.filas[0]!.clasificacion).toBe('pago_directo');
    expect(isr.impuestoDelPagoDirecto).toBe(0);
  });

  it('un mes sin documentos da todo en cero', () => {
    expect(calcular([])).toMatchObject({ rentasTotales: 0, rentasDePagoDirecto: 0, impuestoDelPagoDirecto: 0 });
  });
});

describe('avisos del ISR mensual', () => {
  it('avisa de la retención sin constancia solo con el mes cerrado', () => {
    const f = factura(1_000_000);
    const { filas } = calcular([f], [[f.id, 'esperada']]);

    expect(avisosDelIsr({ filas, mesCerrado: true, pagado: null })).toEqual([AVISO_DE_RETENCION_SIN_CONSTANCIA]);
    expect(avisosDelIsr({ filas, mesCerrado: false, pagado: null })).toEqual([]);
  });

  it('avisa de un posible pago doble si lo que se pagó como pago directo ahora tiene retención', () => {
    const f = factura(1_000_000);
    const { filas } = calcular([f], [[f.id, 'con_constancia']]);

    const pagado = [{ documentoId: f.id, clasificacion: 'pago_directo' as const }];

    expect(avisosDelIsr({ filas, mesCerrado: true, pagado })).toEqual([AVISO_DE_POSIBLE_PAGO_DOBLE]);
    expect(
      avisosDelIsr({ filas, mesCerrado: true, pagado: [{ ...pagado[0]!, clasificacion: 'sujeta_a_retencion' }] }),
    ).toEqual([]);
  });

  it('sin la marca de pagado no se puede avisar del pago doble', () => {
    const f = factura(1_000_000);
    const { filas } = calcular([f], [[f.id, 'con_constancia']]);

    expect(avisosDelIsr({ filas, mesCerrado: true, pagado: null })).toEqual([]);
  });

  it('avisa que falta pagar si lo que contaba con retención ahora es de pago directo, en un mes pagado', () => {
    const filas = [
      { documentoId: 'a', clasificacion: 'pago_directo' as const, retencion: null, base: 100 },
    ] as unknown as Parameters<typeof avisosDelIsr>[0]['filas'];
    const pagado = [{ documentoId: 'a', clasificacion: 'sujeta_a_retencion' as const }];

    expect(avisosDelIsr({ filas, mesCerrado: false, pagado })).toEqual([AVISO_DE_FALTA_PAGAR]);
    expect(avisosDelIsr({ filas, mesCerrado: false, pagado: null })).toEqual([]);
  });
});
