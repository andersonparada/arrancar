/**
 * VCJ-8, puntos 29 y 30-b: con el contenido de los eventos, lo que una venta anulada movió en Clientes, Anticipos de
 * clientes, ingreso y dinero queda en cero, con la fecha de la anulación.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { aceptarDevolucion } from './soporte/aceptar-devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { autorizarVenta, VENTAS } from './ventas-y-cobros.soporte.js';
import {
  abrirTurno,
  anular,
  cerrarTurno,
  crearPersona,
  darCaja,
  deCien,
  eventos,
  nuevoCliente,
  PAGOS,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'EventosAlAnular');
});

type Datos = Record<string, any>;

const NOMBRES = ['venta_registrada', 'venta_entregada', 'cobro_registrado', 'venta_anulada', 'cobro_anulado'] as const;
type Eventos = Record<(typeof NOMBRES)[number], Datos[]>;

async function eventosDe(ventaId: string): Promise<Eventos> {
  const pares = await Promise.all(NOMBRES.map(async (nombre) => [nombre, await eventos(nombre, 'ventaId', ventaId)]));
  return Object.fromEntries(pares) as Eventos;
}

const sumar = (lineas: Datos[]) => lineas.reduce((suma, linea) => suma + (linea.montoCentavos as number), 0);
const sinRecibo = (pagos: Datos[]) => sumar(pagos.filter((pago) => pago.cobroId === null));

type Saldos = { clientes: number; anticipos: number; ingreso: number; dinero: number };

/** La venta (o la entrega de un pedido): su ingreso, su cargo, lo cobrado sin recibo y el anticipo que aplica. */
function asentarVenta(total: Saldos, venta: Datos): void {
  const anticipo = sumar(venta.anticiposAplicados ?? []);
  total.ingreso += venta.totalCentavos;
  total.clientes += (venta.cargoId ? venta.totalCentavos : 0) - anticipo;
  total.anticipos -= anticipo;
  total.dinero += sinRecibo(venta.pagos);
}

/** Un recibo, al registrarse (`signo` 1) o al anularse (-1). */
function asentarRecibo(total: Saldos, recibo: Datos, signo: 1 | -1): void {
  total.dinero += signo * recibo.montoCentavos;
  total.clientes -= signo * sumar(recibo.aplicaciones);
  total.anticipos += signo * recibo.saldoAFavorCentavos;
}

function asentarAnulacion(total: Saldos, venta: Datos): void {
  total.ingreso -= venta.entregada ? venta.totalCentavos : 0;
  total.clientes -= venta.cargoId ? venta.totalCentavos : 0;
  total.dinero -= sumar(venta.pagosSinRecibo);
}

/** Lo que asentaría Contabilidad leyendo solo los eventos (puntos 29 y 31). */
function saldosDe(todos: Eventos): Saldos {
  const total = { clientes: 0, anticipos: 0, ingreso: 0, dinero: 0 };
  const entregadas = todos.venta_registrada.filter((venta) => venta.entrega === 'entregada');
  [...entregadas, ...todos.venta_entregada].forEach((venta) => asentarVenta(total, venta));
  todos.cobro_registrado.forEach((recibo) => asentarRecibo(total, recibo, 1));
  todos.cobro_anulado.forEach((recibo) => asentarRecibo(total, recibo, -1));
  todos.venta_anulada.forEach((venta) => asentarAnulacion(total, venta));
  return total;
}

const EN_CERO = { clientes: 0, anticipos: 0, ingreso: 0, dinero: 0 };

async function anuladaEnCero(venta: { id: string; total: string }, opciones = {}) {
  const respuesta = await anular(e, venta, opciones);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const todos = await eventosDe(venta.id);
  expect(saldosDe(todos)).toEqual(EN_CERO);
  expect(todos.venta_anulada).toEqual([expect.objectContaining({ fecha: HOY, fechaDeLaVenta: HOY })]);
  expect(todos.cobro_anulado.every((c) => c.fechaDeAnulacion === HOY)).toBe(true);
  return todos;
}

const conAnticipo = async (nombre: string) => {
  const clienteId = await nuevoCliente(e, nombre);
  return { clienteId, pedido: await vender(e, deCien(e, '40.00', pedidoCon(clienteId))) };
};

describe('los eventos al anular', () => {
  it('de contado sin recibo: el pago va en pagosSinRecibo', async () => {
    const venta = await vender(e, deCien(e));

    const { venta_anulada, venta_registrada } = await anuladaEnCero(venta);

    expect(venta_registrada[0]).toMatchObject({ cargoId: null });
    expect(venta_anulada[0]).toMatchObject({
      ...{ clienteId: null, cargoId: null, entregada: true, recibosAnulados: [] },
      pagosSinRecibo: [expect.objectContaining({ montoCentavos: 10_000, destinoDelDinero: expect.any(String) })],
    });
  });

  it('un pedido con anticipo sin entregar no revierte ingreso', async () => {
    const { clienteId, pedido } = await conAnticipo('Sin Entregar');

    const { venta_anulada, cobro_anulado } = await anuladaEnCero(pedido);

    expect(venta_anulada[0]).toMatchObject({ clienteId, cargoId: null, entregada: false, pagosSinRecibo: [] });
    expect(cobro_anulado).toEqual([
      expect.objectContaining({ aplicaciones: [], saldoAFavorCentavos: 4_000, esAnticipo: true, ventaId: pedido.id }),
    ]);
  });

  it('el pedido entregado y anulado revierte sus dos recibos', async () => {
    const { clienteId, pedido } = await conAnticipo('Entregado');
    const entregada = await e.dueno.post(`${VENTAS}/${pedido.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '60.00' }],
    });
    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);

    const { venta_entregada, venta_anulada, cobro_anulado } = await anuladaEnCero(pedido);

    const cargoId = venta_entregada[0]!.cargoId as string;
    expect(venta_anulada[0]).toMatchObject({ clienteId, cargoId, entregada: true });
    expect(cobro_anulado).toHaveLength(2);
    expect(cobro_anulado.find((c) => c.esAnticipo)).toMatchObject({
      ...{ aplicaciones: [{ cargoId, montoCentavos: 4_000, fecha: HOY }], saldoAFavorCentavos: 0 },
    });
  });

  it('un recibo de cobro en caja, sin venta, anulado solo, va completo', async () => {
    const clienteId = await nuevoCliente(e, 'Solo El Recibo');
    await comoPropietario(
      `insert into cuentas_por_cobrar.documentos
         (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
       values ($1, $2, 'saldo_inicial', 'cargo', 'factura', $3, 'F-99', $4, $4, 50, 50)`,
      [e.cuenta.empresaId, e.cuenta.cuentaId, clienteId, HOY],
    );
    const [cargo] = (await e.dueno.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo.cargos;
    const pagado = await e.dueno.post(PAGOS, {
      ...{ turnoId: e.turnoId, clienteId, medioId: e.medios.efectivo, monto: '10.00' },
      aplicaciones: [{ cargoId: cargo.id, monto: '10.00' }],
      claveDeIdempotencia: crypto.randomUUID(),
    });
    const cobroId = pagado.cuerpo.recibos[0].cobroId as string;
    const autorizacionId = await autorizarVenta(e, {
      ...{ accion: 'anular_recibo', referencia: cobroId, montoEnCentavos: 1000 },
    });

    const anulado = await e.dueno.post(`${PAGOS}/${cobroId}/anular`, { motivo: 'Error', autorizacionId });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(204);
    expect(await eventos('cobro_anulado', 'cobroId', cobroId)).toEqual([
      expect.objectContaining({
        ...{ clienteId, ventaId: null, montoCentavos: 1000, fechaDeAnulacion: HOY, medio: 'efectivo' },
        ...{ destinoDelDinero: expect.any(String), saldoAFavorCentavos: 0, esAnticipo: false },
        ...{ aplicaciones: [{ cargoId: cargo.id, montoCentavos: 1000, fecha: HOY }], retenciones: [] },
      }),
    ]);
  });

  it('la mixta de Q100.00 con Q30.00, con su turno cerrado', async () => {
    const clienteId = await nuevoCliente(e, 'Mixta Cerrada');
    const venta = await vender(e, deCien(e, '30.00', { clienteId, condicion: 'mixto' }));
    const anulador = await crearPersona(entorno, e, {
      nombres: 'Anastasia',
      permisos: ['ventas.anular', 'ventas.anular-turno-cerrado', 'ventas.ver', 'cajas.ver'],
    });
    await darCaja(entorno, e, { usuarioId: anulador.id, cajaIds: [e.cajaId] });
    await cerrarTurno(e.turnoId);
    const turnoB = await abrirTurno(e, '200.00');
    const autorizacionDeDevolucionId = await aceptarDevolucion(anulador.cliente, {
      ...{ cajaId: e.cajaId, turnoId: turnoB, documentoId: venta.id, medioId: e.medios.efectivo },
      ...{ centavos: 3_000, usuario: e.usuarioDelDueno },
    });

    const { venta_registrada, venta_anulada, cobro_anulado } = await anuladaEnCero(venta, {
      cambios: { autorizacionDeDevolucionId },
      solicita: anulador.cliente,
    });

    const cargoId = venta_registrada[0]!.cargoId as string;
    expect(cargoId).toEqual(expect.any(String));
    expect(venta_anulada[0]).toMatchObject({
      ...{ clienteId, cargoId, entregada: true, regimenIva: null, regimenIsr: null },
      ...{ recibosAnulados: [expect.any(String)], pagosSinRecibo: [] },
    });
    expect(cobro_anulado).toEqual([
      expect.objectContaining({
        ...{ aplicaciones: [{ cargoId, montoCentavos: 3_000, fecha: HOY }], saldoAFavorCentavos: 0, medio: 'efectivo' },
        ...{ destinoDelDinero: expect.any(String), ventaId: venta.id },
      }),
    ]);
    // La devolución de una anulación no publica su propio asiento.
    expect(await eventos('devolucion_registrada', 'clienteId', clienteId)).toEqual([]);
  });
});
