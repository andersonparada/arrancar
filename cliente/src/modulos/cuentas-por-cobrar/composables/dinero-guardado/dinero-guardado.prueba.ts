import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ConteoDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import {
  ayudaDelGasto,
  ayudaDelMotivoDeOtra,
  AYUDA_DEL_DINERO_GUARDADO,
  DESTINOS_QUE_SE_ESCOGEN,
  textoAntesDeFaltante,
} from '../../textos-de-dinero-guardado';
import {
  edicionDeAjuste,
  erroresDeAjuste,
  preguntaDelAjuste,
  solicitudDeAjuste,
  tiposPosibles,
} from './edicion-de-ajuste';
import { centavosContados, edicionDeConteo, erroresDeConteo, solicitudDeConteo } from './edicion-de-conteo';
import {
  destinosDisponibles,
  edicionDeSalida,
  erroresDeSalida,
  resumenDeSalida,
  solicitudDeSalida,
} from './edicion-de-salida';
import { detallesDeConteo, marcaDelConteo, seAnuloSuAjuste, seOfreceAjustar, textoDelAjuste } from './vista-del-dinero';

beforeEach(() => setActivePinia(createPinia()));

const HOY = '2027-01-08';
const conteo = (cambios: Partial<ConteoDeDinero> = {}): ConteoDeDinero => ({
  id: 'c',
  fecha: HOY,
  contadoEn: '2027-01-08T23:40:00.000Z',
  efectivoContado: '450.00',
  contadoPor: null,
  registradoPor: 'Ana',
  efectivoEsperado: '600.00',
  diferencia: '-150.00',
  ajustes: [],
  ...cambios,
});

describe('anotar una salida', () => {
  const gasto = {
    ...edicionDeSalida(),
    efectivo: '300',
    entregadoA: ' Juan ',
    conceptoId: 'k',
    numeroDeComprobante: '12',
  };

  it('sin Bancos ofrece «al banco»; con Bancos no, porque se deposita', () => {
    expect(destinosDisponibles(false)).toContain('banco');
    expect(destinosDisponibles(true)).not.toContain('banco');
  });

  it('manda solo lo del destino escogido', () => {
    expect(erroresDeSalida(gasto, HOY)).toEqual({});
    expect(solicitudDeSalida({ ...gasto, banco: 'se ignora' }, 'clave')).toEqual({
      destino: 'gasto',
      efectivo: '300.00',
      entregadoA: 'Juan',
      conceptoId: 'k',
      tipoDeComprobante: 'recibo',
      numeroDeComprobante: '12',
      claveDeIdempotencia: 'clave',
    });
  });

  it('pide lo que falta según el destino', () => {
    expect(Object.keys(erroresDeSalida(edicionDeSalida(), HOY)).sort()).toEqual([
      'conceptoId',
      'efectivo',
      'entregadoA',
      'numeroDeComprobante',
    ]);
    expect(erroresDeSalida({ ...gasto, tipoDeComprobante: 'ninguno' }, HOY)).toHaveProperty('motivo');
    expect(erroresDeSalida({ ...gasto, destino: 'dueno' }, HOY)).toHaveProperty('motivo');
    expect(erroresDeSalida({ ...gasto, fecha: '2027-01-02' }, HOY)).toHaveProperty('motivo');
    expect(erroresDeSalida({ ...gasto, fecha: '2027-01-09' }, HOY)).toHaveProperty('fecha');
    expect(Object.keys(erroresDeSalida({ ...gasto, destino: 'banco' }, HOY)).sort()).toEqual(
      ['boleta', 'banco', 'cuenta'].sort(),
    );
  });

  it('resume lo que va a pasar antes de guardar', () => {
    const resumen = resumenDeSalida(gasto, 'Combustible');
    expect(resumen).toContain('300.00');
    expect(resumen).toContain('un gasto (Combustible)');
    expect(resumen).toContain('a Juan, con fecha de hoy');
  });
});

describe('contar el dinero', () => {
  it('suma las denominaciones y no deja pasar lo mal escrito', () => {
    const edicion = { cantidades: { '100.00': '4', '50.00': 1 }, contadoPor: ' Luis ' };
    expect(centavosContados(edicion)).toBe(45000);
    expect(solicitudDeConteo(edicion, 'clave')).toEqual({
      efectivo: '450.00',
      contadoPor: 'Luis',
      claveDeIdempotencia: 'clave',
    });
    expect(erroresDeConteo(edicionDeConteo())).toEqual({});
    expect(erroresDeConteo({ cantidades: { '1.00': '1.5' }, contadoPor: '' })).toHaveProperty('efectivo');
  });
});

describe('explicar la diferencia', () => {
  const sobra = conteo({ diferencia: '100.00' });

  it('lo que falta solo es faltante, y va a pérdida', () => {
    expect(tiposPosibles(conteo())).toEqual(['faltante']);
    expect(solicitudDeAjuste({ ...edicionDeAjuste(conteo()), motivo: ' Se perdió ' })).toEqual({
      tipo: 'faltante',
      motivo: 'Se perdió',
      destinoDelFaltante: 'perdida',
    });
    expect(preguntaDelAjuste(edicionDeAjuste(conteo()), conteo()).mensaje).toContain('¿Lo tomó el dueño');
  });

  it('en un sobrante lo del dueño es solo una parte', () => {
    const edicion = { tipo: 'sobrante' as const, motivo: 'm', delDueno: '40' };
    expect(erroresDeAjuste(edicion, sobra)).toEqual({});
    expect(solicitudDeAjuste(edicion)).toMatchObject({ delDueno: '40.00' });
    expect(erroresDeAjuste({ ...edicion, delDueno: '100' }, sobra)).toHaveProperty('delDueno');
    expect(preguntaDelAjuste(edicion, sobra).mensaje).toContain('¿Lo puso el dueño');
  });

  it('un saldo inicial con lo esperado en negativo pregunta si falta anotar algo', () => {
    const negativo = conteo({ efectivoEsperado: '-20.00', diferencia: '470.00' });
    const pregunta = preguntaDelAjuste({ tipo: 'saldo_inicial', motivo: 'm', delDueno: '' }, negativo);
    expect(pregunta).toMatchObject({
      textoCancelar: 'Falta anotar algo',
      textoConfirmar: 'No falta nada, guardar',
      cierraSiNo: true,
    });
  });
});

describe('las tarjetas de los conteos', () => {
  it('ofrece explicar solo el último que no cuadró y nunca se ajustó', () => {
    expect(seOfreceAjustar(conteo(), true)).toBe(true);
    expect(seOfreceAjustar(conteo(), false)).toBe(false);
    expect(seOfreceAjustar(conteo({ diferencia: '0.00' }), true)).toBe(false);
    const anulado = conteo({ ajustes: [{ estado: 'anulado' } as never] });
    expect(seOfreceAjustar(anulado, true)).toBe(false);
    expect(seAnuloSuAjuste(anulado)).toBe(true);
  });

  it('quien no ve las cifras no ve diferencia ni el monto de otro', () => {
    const ajeno = conteo({
      efectivoContado: null,
      efectivoEsperado: undefined,
      diferencia: undefined,
      ajustes: undefined,
    });
    expect(marcaDelConteo(ajeno)).toBeNull();
    expect(detallesDeConteo(ajeno)[0]?.valor).toContain('Lo contó otra persona');
    expect(seOfreceAjustar(ajeno, true)).toBe(false);
    expect(marcaDelConteo(conteo())).toContain('Faltan');
    expect(marcaDelConteo(conteo({ diferencia: '0.00' }))).toBe('Cuadró');
  });
});

describe('compra con factura pagada con el dinero guardado (§20 A-4 y §30)', () => {
  const comoSeAnota = [
    'facturas de compra',
    'el mismo día',
    `«${DESTINOS_QUE_SE_ESCOGEN.otro}»`,
    'Pago de la factura [serie y número] de [proveedor]',
  ];
  const pregunta = AYUDA_DEL_DINERO_GUARDADO.preguntas?.find(({ pregunta }) => pregunta.includes('factura'));
  const soloLibro = { conLibroDeCompras: true };
  const conDeudas = { conLibroDeCompras: true, conCuentasPorPagar: true };

  it('sin las deudas con proveedores, «Un gasto» y la ayuda dicen que la salida se anota y cómo', () => {
    for (const parte of comoSeAnota) {
      expect(ayudaDelGasto(soloLibro)).toContain(parte);
      expect(pregunta?.respuesta).toContain(parte);
    }
  });

  it('con las deudas con proveedores, se paga desde ellas y no se anota a mano', () => {
    expect(ayudaDelGasto(conDeudas)).toContain('con el dinero guardado');
    expect(ayudaDelGasto(conDeudas)).not.toContain(`«${DESTINOS_QUE_SE_ESCOGEN.otro}»`);
    expect(ayudaDelMotivoDeOtra(conDeudas)).toContain('no se anota aquí');
    expect(ayudaDelMotivoDeOtra(conDeudas)).not.toContain('Pago de la factura');
  });

  it('con «Compras ya pagadas» la salida nace de la factura y no se anota a mano', () => {
    const pagadas = { conLibroDeCompras: true, conComprasPagadas: true };

    expect(ayudaDelGasto(pagadas)).toContain('la salida queda anotada sola');
    expect(ayudaDelMotivoDeOtra(pagadas)).toBe('Si es el pago de una factura, anótelo en la factura.');
  });

  it('sin dónde registrar facturas no se habla de ellas', () => {
    expect(ayudaDelGasto({})).not.toContain('factura');
    expect(ayudaDelMotivoDeOtra({})).toBeUndefined();
    expect(ayudaDelMotivoDeOtra(soloLibro)).toContain('Pago de la factura');
  });

  it('la ayuda solo lo pregunta con Libro de compras', () => {
    expect(pregunta?.requiereModulo).toBe('libro-de-compras');
  });

  it('la pregunta del faltante no deja fuera el gasto con factura', () => {
    const conDeudas = { conCuentasPorPagar: true };
    expect(textoAntesDeFaltante()).toContain('tenga o no factura');
    expect(textoAntesDeFaltante(conDeudas)).toContain('con el dinero guardado');
    expect(textoAntesDeFaltante(conDeudas)).not.toContain('tenga o no factura');
    expect(textoAntesDeFaltante({ conComprasPagadas: true })).toContain('pagada en efectivo');
  });
});

describe('textos del ajuste', () => {
  it('el motivo del ajuste escrito con punto final no sale con dos', () => {
    const ajuste = {
      ...{ id: 'a1', tipo: 'faltante' as const, monto: '5.00', motivo: 'Se perdió. ', registradoPor: null },
      ...{ hechoPorUnaSolaPersona: false, fechaDeAnulacion: null, estado: 'vigente' },
    } as unknown as Parameters<typeof textoDelAjuste>[0];

    expect(textoDelAjuste(ajuste)).toMatch(/: Se perdió\.$/);
  });
});
