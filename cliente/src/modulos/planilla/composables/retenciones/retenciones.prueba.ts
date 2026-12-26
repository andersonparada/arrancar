import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { Autorizacion, LoRevisado } from '../../servicios/embargos.tipos';
import type { Retencion } from '../../servicios/retenciones.tipos';
import { detallesDeLoRevisado, lotesDeLiberaciones } from '../embargos/lo-revisado';
import { casillaDeAutorizar } from '../embargos/textos-de-autorizaciones';
import { autorizarEnOrden } from '../embargos/usar-lote-de-liberaciones';
import {
  datosDelPago,
  erroresDelPago,
  opcionesDePartes,
  pagoVacio,
  pideExcepcion,
  resumenDelPago,
  totalDelPago,
} from './edicion-de-pago-de-retencion';
import { agrupar, filtrarLineas, sumar } from './grupos-de-retencion';
import { explicacionesDeLaLinea, porQueEstaFrenado } from './textos-de-retenciones';
import { erroresDeLiberacion } from './usar-liberacion';

beforeEach(() => setActivePinia(createPinia()));

const parte = (monto: string, puedePagar = true, conExcepcion = false) => ({
  monto,
  puedePagar,
  conExcepcion,
  porQueNo: conExcepcion ? ['registro_la_orden'] : [],
});

const linea = (cambios: Partial<Retencion> = {}): Retencion => ({
  ...{ lineaId: 'l1', planillaId: 'p', periodoDesde: '2026-12-01', periodoHasta: '2026-12-15' },
  ...{ antiguedadEnDias: 10, diasDesdeLaAprobacion: 9, trabajador: { id: 't', nombre: 'Ana' } },
  ...{ descuentoId: 'd1', clase: 'embargo_comun', referencia: 'Exp. 1', beneficiario: { id: 'b', nombre: 'Luis' } },
  ...{ retenido: '100.00', pagado: '0.00', devuelto: '0.00', enDisputa: '0.00', porPagar: '100.00' },
  sinDisputa: parte('100.00'),
  liberada: parte('0.00', false),
  ...{ liberacionFrenada: null, situacion: null, urgente: false, vencido: false, alimentosEnCero: false },
  ...{ porInformar: [], impedimento: null, avisos: [], frenos: [] },
  ...cambios,
});

const sinBanco = (lineas: Retencion[]) => ({ ...pagoVacio(lineas), medioReal: 'efectivo' as const, pagador: 'Luis' });
const CONDICIONES = { conBancos: false, hoy: '2026-12-25' };

describe('agrupar lo retenido', () => {
  it('suma por orden y no muestra un total si no ve alguna cifra', () => {
    const grupos = agrupar([linea(), linea({ lineaId: 'l2', urgente: true }), linea({ descuentoId: 'd2' })]);
    expect(grupos.map((g) => [g.lineas.length, g.sePuedePagar, g.urgente])).toEqual([
      [2, '200.00', true],
      [1, '100.00', false],
    ]);
    expect(sumar(['1.00', null])).toBeNull();
  });

  it('lo que no es embargo se junta por beneficiario y los filtros dejan lo suyo', () => {
    const banco = { clase: 'prestamo_de_tercero' as const, beneficiario: { id: 'x', nombre: 'Banco' } };
    const lineas = [linea({ ...banco, descuentoId: 'a' }), linea({ ...banco, lineaId: 'l2', descuentoId: 'b' })];
    expect(agrupar(lineas)).toHaveLength(1);
    expect(filtrarLineas(lineas, 'en_disputa')).toEqual([]);
    expect(filtrarLineas(lineas, 'por_pagar')).toHaveLength(2);
    expect(filtrarLineas(lineas, 'sin_comprobante')).toEqual([]);
  });
});

describe('por qué está frenado', () => {
  it('sin otra causa falta la resolución; con causa se dice cuál', () => {
    expect(porQueEstaFrenado(linea())).toEqual([]);
    expect(porQueEstaFrenado(linea({ enDisputa: '5.00' }))).toEqual(['Falta la resolución del juzgado.']);
    const frenos = linea({ enDisputa: '5.00', frenos: ['no_pagar', 'oficio_de_alimentos'] });
    expect(porQueEstaFrenado(frenos)).toEqual(['Hay una orden de no pagar.', 'Falta aclarar el oficio de alimentos.']);
  });

  it('dice quién no puede pagarlo y por qué', () => {
    const textos = explicacionesDeLaLinea(linea({ sinDisputa: parte('100.00', true, true) }));
    expect(textos.join(' ')).toContain('usted registró la orden');
  });
});

describe('el pago', () => {
  const liberada = linea({ lineaId: 'l2', sinDisputa: parte('0.00', false), liberada: parte('40.00') });

  it('manda cada parte en su lista y suma el total', () => {
    const edicion = sinBanco([linea(), liberada]);
    expect(totalDelPago(edicion)).toBe('140.00');
    expect(datosDelPago(edicion, false)).toMatchObject({
      lineaIds: ['l1'],
      lineaIdsLiberadas: ['l2'],
      forma: 'sin_banco',
      medioReal: 'efectivo',
      comprobante: null,
    });
    expect(resumenDelPago(edicion, 'Juzgado')).toContain('Juzgado');
    expect(erroresDelPago(edicion, CONDICIONES)).toEqual({});
  });

  it('con excepción no van juntas las dos partes y se exige el motivo', () => {
    const propia = linea({ sinDisputa: parte('100.00', true, true) });
    expect(opcionesDePartes([propia, liberada])).toEqual(['libre', 'liberado']);
    const edicion = sinBanco([propia, liberada]);
    expect(pideExcepcion(edicion)).toBe(true);
    expect(erroresDelPago(edicion, CONDICIONES).motivoDeSeparacion).toBeDefined();
    expect(datosDelPago(edicion, false).lineaIdsLiberadas).toEqual([]);
  });

  it('pide la cuenta con Bancos, y algo que pagar', () => {
    const edicion = { ...pagoVacio([linea()]), elegidas: [] };
    expect(Object.keys(erroresDelPago(edicion, { conBancos: true, hoy: '2026-12-25' }))).toEqual([
      'elegidas',
      'cuentaBancariaId',
    ]);
  });
});

describe('liberaciones', () => {
  const solicitud = (id: string, cambios: Partial<Autorizacion> = {}) =>
    ({ id, tipo: 'liberar', estado: 'solicitada', resolucionId: 'r', cambio: null, ...cambios }) as Autorizacion;

  it('la solicitud pide resolución, monto y motivo', () => {
    const vacia = { linea: linea(), resolucionId: null, monto: '', motivo: 'corto' };
    expect(Object.keys(erroresDeLiberacion(vacia))).toEqual(['resolucionId', 'monto', 'motivo']);
  });

  it('autorizar lleva casilla y solo se juntan las que quien mira puede resolver', () => {
    expect(casillaDeAutorizar(solicitud('1'))).toContain('Revisé la resolución');
    expect(lotesDeLiberaciones([solicitud('1'), solicitud('2', { esMia: true })])).toEqual([]);
    expect(lotesDeLiberaciones([solicitud('1'), solicitud('2')])[0]?.solicitudes).toHaveLength(2);
  });

  it('una que falla no detiene a las demás', async () => {
    const detalle = (id: string) => ({ autorizacion: { id, trabajadorNombre: id } }) as never;
    const resultado = await autorizarEnOrden([detalle('a'), detalle('b')], async (d) => {
      if (d.autorizacion.id === 'a') throw new Error('Cambió.');
    });
    expect(resultado).toEqual({ hechas: 1, fallos: ['a: Cambió.'] });
  });

  it('dice a quién iría el dinero', () => {
    const detalles = detallesDeLoRevisado({
      entregaOrdenada: null,
      receptorOrdenado: null,
      cuentaDeEntrega: null,
      fijadoPorNombre: null,
    } as LoRevisado);
    expect(detalles.map(({ etiqueta }) => etiqueta)).toEqual(['Se entrega', 'Quién recibe', 'Lo anotó']);
  });
});
