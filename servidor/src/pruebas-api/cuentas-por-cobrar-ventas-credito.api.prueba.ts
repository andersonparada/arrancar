import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { aceptarDevolucion } from './soporte/aceptar-devolucion.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  autorizarVenta,
  CAJAS,
  P,
  prepararVentas,
  TURNOS,
  VENTAS,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const PAGOS = `/api/${P}/pagos`;
const MOSTRADOR = `/api/${P}/mostrador`;

let e: EscenarioDeVentas;
let vendedor: ClienteApi;
let propietario: string;

const usuario = async (nombres: string, permisos: string[]) => {
  const cliente = await crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Credito', permisos });
  const { id, usuario: nombre } = (await cliente.get('/api/sesion')).cuerpo.usuario;
  return { cliente, id: id as string, nombre: nombre as string };
};

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Ventas al fiado');
  await comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  await comoPropietario('update cuentas_por_cobrar.formas_de_venta set admite_credito = true where id = $1', [
    e.formaId,
  ]);
  const quienVende = await usuario(
    'Celia',
    ['ventas.crear', 'ventas.ver', 'ventas.vender-control', 'ventas.credito', 'ventas.anular', 'cajas.ver']
      .concat('pagos.recibir', 'pagos.anular', 'pagos.anular-turno-cerrado')
      .map((permiso) => `${P}.${permiso}`),
  );
  const quienAutoriza = await usuario(
    'Ramon',
    ['ventas.anular', 'pagos.anular', 'pagos.anular-turno-cerrado', 'ventas.exceder-limite', 'cajas.ver'].map(
      (permiso) => `${P}.${permiso}`,
    ),
  );
  const asignador = await usuario('Ada', [`${P}.cajas.asignar`]);
  for (const { id } of [quienVende, quienAutoriza]) {
    await asignador.cliente.put(`${CAJAS}/accesos/${id}`, { cajaIds: [e.cajaId] });
  }
  vendedor = quienVende.cliente;
  propietario = (await e.cuenta.propietario.get('/api/sesion')).cuerpo.usuario.usuario as string;
  e = { ...e, vendedor, usuarioDelEncargado: quienAutoriza.nombre };
});

const cliente = async (nombre: string) => (await registrarCliente(e.cuenta, nombre)).clienteId;

const vender = async (cambios: Record<string, unknown>) => {
  const respuesta = await vendedor.post(VENTAS, ventaDe(e, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
};

const mixta = (clienteId: string) => ({
  clienteId,
  condicion: 'mixto',
  pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
});

const saldo = async (clienteId: string) => (await vendedor.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo.saldo;

const pagar = async (clienteId: string, monto: string) => {
  const deuda = (await vendedor.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo;
  const respuesta = await vendedor.post(PAGOS, {
    turnoId: e.turnoId,
    clienteId,
    medioId: e.medios.efectivo,
    monto,
    aplicaciones: [{ cargoId: deuda.cargos[0].id, monto }],
    claveDeIdempotencia: randomUUID(),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.recibos[0].cobroId as string;
};

const autorizar = (accion: 'anular_venta' | 'anular_recibo' | 'exceder_limite', referencia: string, monto: number) =>
  autorizarVenta(e, { accion, referencia, montoEnCentavos: monto });

describe('venta al crédito y mixta', () => {
  it('una mixta deja el cargo, el recibo del pago inicial y el resto debiendo; repetirla no duplica', async () => {
    const clienteId = await cliente('Mixto Uno');
    const solicitud = ventaDe(e, mixta(clienteId));
    const primera = await vendedor.post(VENTAS, solicitud);
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(primera.cuerpo).toMatchObject({ condicion: 'mixto', recibos: [{ monto: '20.00', saldoNuevo: '30.00' }] });
    expect(await saldo(clienteId)).toBe('30.00');

    const repetida = await vendedor.post(VENTAS, solicitud);
    expect(repetida.cuerpo.recibos).toEqual(primera.cuerpo.recibos);
    expect((await vendedor.get(`${VENTAS}/${primera.cuerpo.id}/recibos`)).cuerpo).toHaveLength(1);
    expect(await saldo(clienteId)).toBe('30.00');
  });

  it('fiar exige cliente y el permiso de crédito', async () => {
    const sinCliente = await vendedor.post(VENTAS, ventaDe(e, { condicion: 'credito', pagos: [] }));
    expect(sinCliente.cuerpo.error.codigo).toBe('condicion_de_venta_invalida');

    const clienteId = await cliente('Sin Permiso');
    const sinPermiso = await e.encargado.post(VENTAS, ventaDe(e, { clienteId, condicion: 'credito', pagos: [] }));
    expect(sinPermiso.estado).toBe(403);
  });

  it('sobre el límite pide la autorización de un encargado', async () => {
    const clienteId = await cliente('Con Limite');
    await comoPropietario(
      `insert into cuentas_por_cobrar.condiciones_de_credito (empresa_id, cuenta_id, cliente_id, limite_de_credito)
       values ($1, $2, $3, 10)`,
      [e.cuenta.empresaId, e.cuenta.cuentaId, clienteId],
    );
    const solicitud = ventaDe(e, { clienteId, condicion: 'credito', pagos: [] });
    const rechazada = await vendedor.post(VENTAS, solicitud);
    expect(rechazada.cuerpo.error.codigo).toBe('limite_de_credito_excedido');

    const autorizacionDeLimiteId = await autorizar('exceder_limite', solicitud.claveDeIdempotencia, 5_000);
    const autorizada = await vendedor.post(VENTAS, { ...solicitud, autorizacionDeLimiteId });
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(201);

    const credito = await vendedor.get(`${MOSTRADOR}/clientes/${clienteId}/credito`);
    expect(credito.cuerpo).toMatchObject({ saldo: '50.00', limite: '10.00', disponible: '0.00' });
  });

  it('busca clientes en el mostrador sin permisos de cartera ni de terceros', async () => {
    const respuesta = await vendedor.get(`${MOSTRADOR}/clientes?buscar=Con%20Lim`);
    expect(respuesta.cuerpo).toEqual([expect.objectContaining({ nombre: 'Con Limite' })]);
  });
});

describe('anular una venta fiada', () => {
  const anular = async (ventaId: string) =>
    vendedor.post(`${VENTAS}/${ventaId}/anular`, {
      motivo: 'Error de digitación',
      autorizacionId: await autorizar('anular_venta', ventaId, 5_000),
    });

  it('anula sus recibos y su cargo', async () => {
    const clienteId = await cliente('Anulado Uno');
    const venta = await vender(mixta(clienteId));

    const respuesta = await anular(venta.id);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await saldo(clienteId)).toBe('0.00');
    const [recibo] = (await vendedor.get(`${VENTAS}/${venta.id}/recibos`)).cuerpo;
    expect(recibo.estado).toBe('anulado');
  });

  it('con un abono posterior pide anular antes ese recibo', async () => {
    const clienteId = await cliente('Con Abono');
    const venta = await vender(mixta(clienteId));
    await pagar(clienteId, '10.00');

    const respuesta = await anular(venta.id);
    expect(respuesta.cuerpo.error.codigo).toBe('venta_con_abonos');
    expect(await saldo(clienteId)).toBe('20.00');
  });
});

describe('pedido con anticipo', () => {
  it('el anticipo queda a favor, al entregar se cobra el resto y no se entrega dos veces', async () => {
    const clienteId = await cliente('Pedido Uno');
    const pedido = await vender({
      clienteId,
      entrega: 'pendiente',
      motivoDeControl: 'pedido_sin_entrega',
      pagos: [{ medioId: e.medios.efectivo, monto: '20.00' }],
      anticipo: { naturaleza: 'bien' },
    });
    expect(pedido).toMatchObject({ entrega: 'pendiente', recibos: [{ monto: '20.00' }] });

    const entregar = () =>
      vendedor.post(`${VENTAS}/${pedido.id}/entregar`, { pagos: [{ medioId: e.medios.efectivo, monto: '30.00' }] });
    const pedidos = await vendedor.get(`${MOSTRADOR}/pedidos`);
    expect(pedidos.cuerpo).toContainEqual(expect.objectContaining({ id: pedido.id, total: pedido.total }));
    const entregada = await entregar();
    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);
    expect(entregada.cuerpo).toMatchObject({ entrega: 'entregada' });
    expect(entregada.cuerpo.recibos).toHaveLength(2);
    expect(await saldo(clienteId)).toBe('0.00');
    expect((await entregar()).cuerpo.error.codigo).toBe('pedido_no_entregable');
  });
});

describe('anular un recibo de la caja', () => {
  const anular = async (cobroId: string, cambios: Record<string, unknown> = {}) =>
    vendedor.post(`${PAGOS}/${cobroId}/anular`, {
      motivo: 'Cliente equivocado',
      autorizacionId: await autorizar('anular_recibo', cobroId, 1_000),
      ...cambios,
    });

  const movimientosDe = (cobroId: string) =>
    comoPropietario<{ tipo: string; estado: string }>(
      `select m.tipo, m.estado from cuentas_por_cobrar.cobros c
       join cuentas_por_cobrar.movimientos_de_caja m
         on m.id = c.movimiento_de_caja_id or m.movimiento_relacionado_id = c.movimiento_de_caja_id
       where c.id = $1 order by m.numero`,
      [cobroId],
    );

  it('con el turno abierto anula el movimiento y la deuda vuelve; no se anula dos veces', async () => {
    const clienteId = await cliente('Recibo Uno');
    await vender({ clienteId, condicion: 'credito', pagos: [] });
    const cobroId = await pagar(clienteId, '10.00');
    // El ajuste por diferencia menor depende de su cobro (también el que un traslado deja en la factura).
    await comoPropietario(
      `insert into cuentas_por_cobrar.ajustes_de_saldo
         (empresa_id, cliente_id, documento_id, monto, fecha, causa, motivo, cobro_id)
       select a.empresa_id, a.cliente_id, a.cargo_id, 0.75, current_date, 'diferencia_menor', 'Centavos', a.cobro_id
       from cuentas_por_cobrar.aplicaciones_de_cobros a where a.cobro_id = $1`,
      [cobroId],
    );

    expect((await anular(cobroId)).estado).toBe(204);
    expect(
      await comoPropietario('select estado from cuentas_por_cobrar.ajustes_de_saldo where cobro_id = $1', [cobroId]),
    ).toEqual([{ estado: 'anulado' }]);
    expect(await saldo(clienteId)).toBe('50.00');
    expect(await movimientosDe(cobroId)).toEqual([{ tipo: 'abono_de_cartera', estado: 'anulada' }]);
    expect((await anular(cobroId)).cuerpo.error.codigo).toBe('recibo_ya_anulado');
  });

  it('el recibo de una venta no se anula solo', async () => {
    const venta = await vender(mixta(await cliente('Recibo De Venta')));

    const respuesta = await anular(venta.recibos[0].cobroId);
    expect(respuesta.cuerpo.error.codigo).toBe('recibo_de_una_venta');
  });

  it('con el turno cerrado devuelve el dinero por un turno abierto de la misma caja', async () => {
    const clienteId = await cliente('Recibo Cerrado');
    await vender({ clienteId, condicion: 'credito', pagos: [] });
    const cobroId = await pagar(clienteId, '10.00');
    await comoPropietario(
      `update cuentas_por_cobrar.turnos set estado = 'cerrado', cerrado_en = now(), foto_de_cierre = '{}' where id = $1`,
      [e.turnoId],
    );

    const datos = await vendedor.get(`${PAGOS}/${cobroId}/anulacion`);
    expect(datos.cuerpo).toMatchObject({ cajaId: e.cajaId, monto: '10.00', turnoCerrado: true, impedimento: null });

    const sinTurno = await anular(cobroId);
    expect(sinTurno.cuerpo.error.codigo).toBe('turno_de_devolucion_requerido');

    const turno = await e.cuenta.propietario.post(TURNOS, { cajaId: e.cajaId, fondoInicial: '100.00' });
    // El turno es de otra persona: tiene que aceptar la salida (S-10).
    const sinAceptar = await anular(cobroId, { turnoId: turno.cuerpo.id });
    expect(sinAceptar.cuerpo.error.codigo).toBe('autorizacion_requerida');
    const aceptacion = await aceptarDevolucion(vendedor, {
      ...{ cajaId: e.cajaId, turnoId: turno.cuerpo.id, documentoId: cobroId, medioId: e.medios.efectivo },
      ...{ centavos: 1000, usuario: propietario },
    });
    const devuelta = await anular(cobroId, { turnoId: turno.cuerpo.id, autorizacionDeDevolucionId: aceptacion });
    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(204);
    expect(await saldo(clienteId)).toBe('50.00');
    expect(await movimientosDe(cobroId)).toEqual([
      { tipo: 'abono_de_cartera', estado: 'vigente' },
      { tipo: 'devolucion', estado: 'vigente' },
    ]);
  });
});
