import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { Autorizacion, DetalleDeAutorizacion, LoRevisado } from '../../servicios/embargos.tipos';
import type { Retencion } from '../../servicios/retenciones.tipos';
import {
  detallesDeLaResolucionDelLote,
  detallesDeLoRevisado,
  lotesDeLiberaciones,
  rotulosDeLaDecision,
} from '../embargos/lo-revisado';
import { casillaDeAutorizar } from '../embargos/casilla-de-autorizar';
import { autorizarEnOrden } from '../embargos/usar-lote-de-liberaciones';
import {
  avisoDeMontoDistinto,
  avisosDeLoElegido,
  conLineasAlDia,
  datosDelPago,
  erroresDelPago,
  opcionesDePartes,
  pagoVacio,
  pideExcepcion,
  resumenDelPago,
  totalDelPago,
} from './edicion-de-pago-de-retencion';
import { agrupar, filtrarLineas, sumar } from './grupos-de-retencion';
import { explicacionesDeLaLinea, porQueEstaFrenado, sePuedePedirLiberacion } from './textos-de-retenciones';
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
  ...{ retenido: '100.00', pagado: '0.00', devuelto: '0.00', enDisputa: '0.00', frenado: '0.00', porPagar: '100.00' },
  sinDisputa: parte('100.00'),
  liberada: parte('0.00', false),
  ...{ liberacionFrenada: null, situacion: null, urgente: false, vencido: false, alimentosEnCero: false },
  ...{ porInformar: [], impedimento: null, avisos: [], frenos: [] },
  ...{ reasignado: '0.00', reasignadoA: [], puedePasarse: false },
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
    expect(porQueEstaFrenado(linea({ frenado: '5.00' }))).toEqual(['Falta la resolución del juzgado.']);
    const frenos = linea({ frenado: '5.00', frenos: ['no_pagar', 'oficio_de_alimentos'] });
    expect(porQueEstaFrenado(frenos)).toEqual([
      expect.stringContaining('Hay una orden de no pagar.'),
      expect.stringContaining('no está claro o falta completar'),
    ]);
  });

  it('con el oficio claro no pide aclarar nada: hace falta una resolución', () => {
    const [texto] = porQueEstaFrenado(linea({ frenado: '5.00', frenos: ['alimentos_lo_alcanzan'] }));
    expect(texto).toContain('hace falta una resolución del juzgado');
    expect(texto).not.toContain('aclar');
  });

  it('dice quién no puede pagarlo y por qué', () => {
    const textos = explicacionesDeLaLinea(linea({ sinDisputa: parte('100.00', true, true) }));
    expect(textos.join(' ')).toContain('usted registró la orden');
  });

  it('une con «y» el último motivo', () => {
    const sinDisputa = { ...parte('100.00', true, true), porQueNo: ['registro_la_orden', 'fijo_el_receptor'] };
    const textos = explicacionesDeLaLinea(linea({ sinDisputa }));
    expect(textos.join(' ')).toContain('usted registró la orden y usted puso a quién se entrega.');
  });
});

describe('una línea con lo disputado ya liberado', () => {
  const liberada = linea({
    ...{ monto: undefined, porPagar: '700.00', enDisputa: '400.00', frenado: '0.00' },
    sinDisputa: parte('300.00'),
    liberada: parte('400.00'),
  } as Partial<Retencion>);

  it('no dice que algo queda frenado, ni ofrece pedir liberación, ni sale en «En disputa»', () => {
    expect(porQueEstaFrenado(liberada)).toEqual([]);
    expect(sePuedePedirLiberacion(liberada)).toBe(false);
    expect(filtrarLineas([liberada], 'en_disputa')).toEqual([]);
    expect(agrupar([liberada])[0]).toMatchObject({ enDisputa: '0.00', sePuedePagar: '700.00' });
  });

  it('tras el cese ya liberado no dice que no lo entregue', () => {
    const textos = explicacionesDeLaLinea({ ...liberada, situacion: 'tras_el_cese' }).join(' ');
    expect(textos).toContain('Ya se autorizó liberarlo');
    expect(textos).not.toContain('No lo entregue');
  });
});

describe('lo que no se entrega todavía', () => {
  it('tras el cese dice que no se entregue ni se devuelva, y que se calcule de nuevo', () => {
    const textos = explicacionesDeLaLinea(linea({ situacion: 'tras_el_cese', frenado: '100.00' })).join(' ');
    expect(textos).toContain('Si ya cobró, con el levantamiento anotado puede pedir devolvérselo');
    expect(textos).toContain('calcúlela de nuevo');
    // Con la orden vigente, recalcular volvería a retener.
    expect(textos.indexOf('termine la orden')).toBeGreaterThan(-1);
    expect(textos.indexOf('termine la orden')).toBeLessThan(textos.indexOf('anule la planilla'));
  });

  it('en una orden por error no habla de resolución ni ofrece pedir liberación', () => {
    const porError = linea({ situacion: 'orden_por_error', impedimento: 'orden_por_error', frenado: '100.00' });
    const textos = explicacionesDeLaLinea(porError).join(' ');
    expect(textos).toContain('pida devolvérselo al trabajador');
    expect(textos).not.toContain('Falta la resolución');
    expect(sePuedePedirLiberacion(porError)).toBe(false);
  });
});

describe('antes de entregar', () => {
  const aviso = { codigo: 'trabajador_sin_cobrar', detalle: 'El trabajador todavía no ha cobrado este recibo.' };

  it('la ventana y la confirmación llevan los avisos de lo marcado y que se revise el recibo', () => {
    const edicion = sinBanco([linea({ avisos: [aviso] }), linea({ lineaId: 'l2', avisos: [aviso] })]);
    expect(avisosDeLoElegido(edicion).map(({ codigo }) => codigo)).toEqual([aviso.codigo, 'revise_el_recibo']);
    expect(resumenDelPago(edicion, 'Juzgado')).toContain(aviso.detalle);
    expect(avisosDeLoElegido({ ...edicion, elegidas: [] })).toEqual([]);
  });

  it('avisa si se registró otro monto que el confirmado', () => {
    expect(avisoDeMontoDistinto('700.00', '700.00')).toEqual([]);
    expect(avisoDeMontoDistinto(null, '300.00')).toEqual([]);
    expect(avisoDeMontoDistinto('700.00', '300.00')[0]?.detalle).toContain('300.00');
  });

  it('al poner al día conserva lo escrito y lo que se había desmarcado', () => {
    const vieja = { ...sinBanco([linea(), linea({ lineaId: 'l2' })]), elegidas: ['l2'] };
    const nueva = conLineasAlDia(vieja, [linea(), linea({ lineaId: 'l2', sinDisputa: parte('30.00') })], {
      conservarMarcas: true,
    });
    expect([nueva.elegidas, nueva.pagador, totalDelPago(nueva)]).toEqual([['l2'], 'Luis', '30.00']);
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
  it('el lote muestra la resolución una vez, con las órdenes que favorece', () => {
    const orden = { id: 'o1', clase: 'embargo_comun', expediente: 'E-9' };
    const resolucion = {
      ...{ descuentoId: 'o1', tipo: 'sobre_lo_retenido', recibidaEl: '2026-12-20', recibidaPor: 'Ana' },
      ...{ favoreceAEsta: true, otrasOrdenes: [], destinoDeLoRetenido: 'entregar_al_acreedor' },
    };
    const detalle = { resolucion, orden, otrasOrdenes: [] } as unknown as DetalleDeAutorizacion;
    const detalles = detallesDeLaResolucionDelLote([detalle, detalle]);
    expect(detalles.map(({ etiqueta }) => etiqueta)).toContain('Lo retenido');
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Favorece a')?.valor).toContain('E-9');
    expect(detallesDeLaResolucionDelLote([])).toEqual([]);
  });

  const solicitud = (id: string, cambios: Partial<Autorizacion> = {}) =>
    ({ id, tipo: 'liberar', estado: 'solicitada', resolucionId: 'r', cambio: null, ...cambios }) as Autorizacion;

  it('la solicitud pide resolución, monto y motivo', () => {
    const vacia = { linea: linea(), resolucionId: null, ordenDestinoId: null, monto: '', motivo: 'corto' };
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

  it('en un traslado rotula a quién se entrega, su beneficiario y la orden que pierde', () => {
    expect(rotulosDeLaDecision('reasignar')).toEqual({
      entrega: 'Se entregará a',
      orden: 'La orden que pierde el dinero',
    });
    const detalles = detallesDeLoRevisado({
      beneficiarioNombre: 'Ana Pérez',
      periodoDesde: '2026-12-01',
      periodoHasta: '2026-12-15',
    } as LoRevisado);
    expect(detalles[0]).toMatchObject({ etiqueta: 'Beneficiario', valor: 'Ana Pérez' });
  });

  it('dice a quién iría el dinero', () => {
    const detalles = detallesDeLoRevisado({
      entregaOrdenada: null,
      receptorOrdenado: null,
      cuentaDeEntrega: null,
      fijadoPorNombre: null,
      periodoDesde: '2026-12-01',
      periodoHasta: '2026-12-15',
    } as LoRevisado);
    expect(detalles[0]?.valor).toContain('2026');
    expect(detalles.map(({ etiqueta }) => etiqueta)).toEqual(['Período', 'Se entrega', 'Quién recibe', 'Lo anotó']);
  });
});
