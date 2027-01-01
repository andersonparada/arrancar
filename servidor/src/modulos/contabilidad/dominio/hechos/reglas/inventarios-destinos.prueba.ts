/** A qué cuenta va lo que un flete o una rebaja encuentra ya salido, y la nota sin la marca (§CT-INV-b.6). */
import { describe, expect, it } from 'vitest';
import { diferencia, flete, lineas, partidasDe, recalculo, salida } from './pruebas-de-costos.soporte.js';

const DE_FALTANTE = { clase: 'ajuste', destino: null, causa: 'robo_o_hurto' };
const especial = (causa: string) => salida({ clase: 'salida_especial', destino: null, causa });

/** La única salida de un flete de Q10.00 con Q6.00 absorbidos: la línea de su cuenta. */
const cuentaConCostoDeVentas = (una: object) =>
  lineas(partidasDe(flete([{ ...una, montoCentavos: 400 }], { ajusteDeLoSalido: 'costo_de_ventas' }))[0]!)[1];

describe('con «todo a costo de ventas»', () => {
  it.each([
    ['retiro del dueño', especial('retiro_del_dueno'), 'retiros_del_propietario: 400/0'],
    ['donación', especial('donacion'), 'donaciones_y_muestras:donacion 400/0'],
    [
      'faltante sin soporte',
      salida({ ...DE_FALTANTE, conSoporte: false }),
      'faltantes_de_inventario:sin_soporte 400/0',
    ],
    ['obra', salida({ destino: 'obra_de_activo_fijo' }), 'construcciones_en_curso: 400/0'],
    ['muestra', especial('muestra'), 'costo_de_ventas:suministros 400/0'],
    ['faltante con soporte', salida({ ...DE_FALTANTE, conSoporte: true }), 'costo_de_ventas:suministros 400/0'],
  ])('%s', (_nombre, una, esperada) => {
    expect(cuentaConCostoDeVentas(una)).toBe(esperada);
  });
});

describe('lo devuelto antes de la factura que cambia de costo (ME-LLEGO, §9)', () => {
  const devuelto = salida({ clase: 'devolucion_por_facturar', destino: null, conceptoDeGastoId: null });

  it('un recálculo lo lleva al costo de ventas', () => {
    const partida = partidasDe(recalculo({ diferencias: [diferencia({ ...devuelto, residuoCentavos: 0 })] }))[0]!;

    expect(lineas(partida)).toContain('costo_de_ventas:suministros 80/0');
  });

  it('la parte de un flete que le toca también', () => {
    const partida = partidasDe(flete([{ ...devuelto, montoCentavos: 400 }]))[0]!;

    expect(lineas(partida)).toContain('costo_de_ventas:suministros 400/0');
  });
});

describe('el flete que encuentra ya salido lo que fue merma normal', () => {
  const merma = salida({ ...DE_FALTANTE, causa: 'merma_normal', conSoporte: false });
  it.each(['segun_destino', 'costo_de_ventas'])('va a la merma con «%s»', (ajusteDeLoSalido) => {
    const partida = partidasDe(flete([{ ...merma, montoCentavos: 400 }], { ajusteDeLoSalido }))[0]!;
    expect(lineas(partida)[1]).toBe('merma_normal: 400/0');
  });
});

describe('la clave congelada en el evento', () => {
  const gasto = [{ ...salida(), montoCentavos: 400 }];
  const cuentaDe = (ajusteDeLoSalido: string | null) => lineas(partidasDe(flete(gasto, { ajusteDeLoSalido }))[0]!)[1];

  it('manda sobre el valor de ahora; sin ella (Contabilidad apagada) rige el vigente', () => {
    expect(cuentaDe('costo_de_ventas')).toBe('costo_de_ventas:suministros 400/0');
    expect(cuentaDe('segun_destino')).toBe('gasto_por_concepto:k 400/0');
    expect(cuentaDe(null)).toBe('gasto_por_concepto:k 400/0');
  });
});

/** Un flete de Q11.20 con Q1.20 de IVA no acreditable, o su rebaja. */
const conIva = { costoCentavos: 1_120, ivaNoAcreditableCentavos: 120, lineaEnPuente: false, conceptoDeGastoId: 'f' };
const reparto = (signo: 1 | -1, cambios: object = {}) => ({
  movimientoDeEntradaId: 'e',
  absorbidoCentavos: 720 * signo,
  aResultadosCentavos: 400 * signo,
  tipoDeInventario: 'suministros',
  porSalida: [{ ...salida(), montoCentavos: 400 * signo }],
  sinSalidaCentavos: 0,
  ...cambios,
});
const renglones = [{ tipoDeInventario: 'suministros', ...conIva }];

describe('flete con línea del libro a gasto', () => {
  it('abona el gasto y el IVA no acreditable enteros: cada cuenta del flete queda en cero', () => {
    const partida = partidasDe(flete([], { renglones, repartos: [reparto(1)] }))[0]!;

    expect(lineas(partida)).toEqual([
      'inventario:suministros 720/0',
      'gasto_por_concepto:k 400/0',
      'gasto_por_concepto:f 0/1000',
      'iva_no_acreditable: 0/120',
    ]);
  });

  it('lo que no tiene salida va al costo de ventas del tipo de la entrada', () => {
    const otro = reparto(1, {
      porSalida: [],
      sinSalidaCentavos: 400,
      tipoDeInventario: 'mercaderia',
      tipoDeLaEntrada: 'suministros',
    });

    const partida = partidasDe(flete([], { repartos: [otro] }))[0]!;

    expect(lineas(partida)).toContain('inventario:mercaderia 720/0');
    expect(lineas(partida)).toContain('costo_de_ventas:suministros 400/0');
  });
});

describe('rebaja con nota sin la marca de inventario', () => {
  it('lleva los cuatro casos según dónde quedó la nota', () => {
    const datos = { clase: 'rebaja_de_costo', documentoDeCompraId: 'nota', renglones, repartos: [reparto(-1)] };

    const partida = partidasDe(flete([], datos))[0]!;
    const { segunElOrigen } = partida;
    const debe = (lista: { rol: string; debe: number }[]) => lista.map((l) => `${l.rol} ${l.debe}`);

    // Mismo ejercicio: la regla, el gasto que la nota abonó.
    expect(lineas(partida).slice(-2)).toEqual(['gasto_por_concepto:f 1000/0', 'iva_no_acreditable: 120/0']);
    // Mismo ejercicio con la factura de un año cerrado, año anterior y recogida por la apertura.
    expect(debe(segunElOrigen!.siElOrigenAbono!.lineas)).toEqual(['otros_ingresos 1000', 'iva_no_acreditable 120']);
    expect(debe(segunElOrigen!.ejercicioAnterior)).toEqual(['ajustes_de_ejercicios_anteriores 1120']);
    expect(debe(segunElOrigen!.recogidoPorLaApertura)).toEqual(['apertura_por_regularizar 1120']);
    expect(segunElOrigen!.avisoDeEjercicioAnterior).toBe('nota_de_ejercicio_anterior');
  });
});

describe('obra ya en uso', () => {
  it('el detalle dice cuánto es de la obra, del inventario y de lo ya salido', () => {
    const obra = { ...salida({ destino: 'obra_de_activo_fijo', activoFijoId: 'activo' }), montoCentavos: 300 };

    const plan = flete([obra, { ...salida(), montoCentavos: 100 }], { obrasEnUso: ['activo'] });

    expect(plan).toMatchObject({ tipo: 'en_espera', codigo: 'obra_en_uso' });
    expect(plan.tipo === 'en_espera' && plan.detalle).toContain(
      'De la obra: Q3.00; del inventario: Q6.00; de lo ya salido: Q1.00.',
    );
  });

  it('también en un recálculo', () => {
    const plan = recalculo({
      obrasEnUso: ['activo'],
      diferencias: [diferencia({})],
      repartos: [],
    });

    expect(plan.tipo === 'en_espera' && plan.detalle).toContain('de lo ya salido: Q0.80.');
  });
});
