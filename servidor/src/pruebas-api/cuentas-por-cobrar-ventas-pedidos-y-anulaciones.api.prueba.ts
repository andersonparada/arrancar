/**
 * VCJ-8, puntos 15 y 24: el pedido hasta su entrega (inscripción, permiso, anticipo reservado y sin factura, eventos,
 * Ganadería) y las anulaciones con recibos en grupo, abonos de otra caja y operaciones a la vez.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import { enTransaccionSegura } from '../modulos/core/compartido/pruebas/en-transaccion-segura.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { autorizarVenta, CAJAS, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  abrirTurno,
  anular,
  auditoria,
  cerrarTurno,
  crearPersona,
  darCaja,
  deCien,
  eventos,
  funciones,
  nuevoCliente,
  PAGOS,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
const CONFIGURACION = '/api/configuracion';
let e: EscenarioVcj8;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'PedidosYAnulaciones', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
});

async function configurar(clave: string, valor: unknown) {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  const cambio = await entorno.soporte.put(`${CONFIGURACION}/${clave}`, { nivel: 'empresa', valor });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
}

const inscribir = (nit: string | null) =>
  comoPropietario('update core.empresas set nit = $2 where id = $1', [e.cuenta.empresaId, nit]);

const entregar = (ventaId: string, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(`${VENTAS}/${ventaId}/entregar`, {
    pagos: [{ medioId: e.medios.efectivo, monto: '60.00' }],
    ...cambios,
  });

const conAnticipo = async (nombre: string) => {
  const clienteId = await nuevoCliente(e, nombre);
  const pedido = await vender(e, deCien(e, '40.00', pedidoCon(clienteId)));
  return { clienteId, pedido };
};

const cargosDe = async (clienteId: string) =>
  (await e.dueno.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo.cargos as { id: string }[];

const pagar = (clienteId: string, aplicaciones: { cargoId: string; monto: string }[], turnoId = e.turnoId) =>
  e.dueno.post(PAGOS, {
    ...{ turnoId, clienteId, medioId: e.medios.efectivo, aplicaciones },
    monto: aplicaciones.reduce((suma, linea) => suma + Number(linea.monto), 0).toFixed(2),
    claveDeIdempotencia: randomUUID(),
  });

const anularRecibo = async (cobroId: string, centavos: number, cambios: Record<string, unknown> = {}) => {
  const autorizacionId = await autorizarVenta(e, {
    ...{ accion: 'anular_recibo', referencia: cobroId, montoEnCentavos: centavos },
  });
  return e.dueno.post(`${PAGOS}/${cobroId}/anular`, { motivo: 'Error', autorizacionId, ...cambios });
};

describe('el pedido hasta su entrega', () => {
  it('deja el evento de la venta entregada y la auditoría de la corrección', async () => {
    const { pedido } = await conAnticipo('Con Evento');

    expect((await entregar(pedido.id)).estado).toBe(200);

    const [evento] = await eventos('venta_entregada', 'ventaId', pedido.id);
    expect(evento).toMatchObject({
      ...{ fecha: HOY, fechaDelPedido: HOY, condicion: 'contado', totalCentavos: 10_000, porCobrarCentavos: 0 },
      anticiposAplicados: [{ cobroId: expect.any(String), montoCentavos: 4_000 }],
      pagos: [expect.objectContaining({ montoCentavos: 6_000 })],
      lineas: [expect.objectContaining({ costoCentavos: null })],
    });
    expect((await auditoria(pedido.id)).map((rastro) => rastro.accion)).toContain('corregir');
  });

  it('Ganadería no lo encuentra mientras está pendiente', async () => {
    const { pedido } = await conAnticipo('Sin Entregar');
    const usuarioId = (await e.dueno.get('/api/sesion')).cuerpo.usuario.id as string;
    const operador = { ...e.cuenta, usuarioId, esSuperacceso: false };
    const buscar = () =>
      enTransaccionSegura(operador, () =>
        mediador.enviar(operador, 'cuentas-por-cobrar.obtener_venta', { numero: pedido.numeroImpreso, fecha: HOY }),
      );

    expect(await buscar()).toBeNull();
    await entregar(pedido.id);
    expect(await buscar()).toMatchObject({ ventaId: pedido.id });
  });

  it('con los pedidos deshabilitados se entrega el que ya estaba pendiente', async () => {
    const { pedido } = await conAnticipo('Ya Pendiente');
    await configurar(`${P}.pedidos.habilitados`, false);

    const entregada = await entregar(pedido.id);

    await configurar(`${P}.pedidos.habilitados`, true);
    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);
  });

  it('el anticipo queda reservado: no se aplica a otra deuda, ni mientras se entrega', async () => {
    const { clienteId, pedido } = await conAnticipo('Reservado');
    await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));
    const [cargo] = await cargosDe(clienteId);
    const [recibo] = (await e.dueno.get(`${VENTAS}/${pedido.id}/recibos`)).cuerpo;
    const aplicar = () =>
      e.dueno.post(`/api/${P}/cobros/${recibo.cobroId}/aplicar`, {
        aplicaciones: [{ cargoId: cargo!.id, monto: '40.00' }],
      });

    expect((await aplicar()).cuerpo.error.codigo).toBe('anticipo_reservado');
    const [usado, entregada] = await Promise.all([aplicar(), entregar(pedido.id)]);

    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);
    expect(usado.estado, JSON.stringify(usado.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(usado.estado).toBeLessThan(500);
  });

  it('inscrita la empresa antes de entregar, valen los datos del día y pide motivo; lo pedido no cambia', async () => {
    const clienteId = await nuevoCliente(e, 'Se Inscribio');
    const pedido = await vender(e, deCien(e, '40.00', pedidoCon(clienteId, { motivoDeControl: undefined })));
    await inscribir('5300002');
    await comoPropietario(
      `insert into libro_de_compras.datos_fiscales_de_empresa (empresa_id, vigente_desde, tipo_de_persona, regimen_iva, regimen_isr)
       values ($1, null, 'individual', 'pequeno_contribuyente', null)`,
      [e.cuenta.empresaId],
    );

    const abierto = await e.vendedor.get(`${VENTAS}/${pedido.id}`);
    const sinMotivo = await entregar(pedido.id);
    const conMotivo = await entregar(pedido.id, { motivoDeControl: 'contingencia' });

    const [venta] = await comoPropietario<{ regimen_iva: string | null }>(
      'select regimen_iva from cuentas_por_cobrar.ventas where id = $1',
      [pedido.id],
    );
    await comoPropietario('delete from libro_de_compras.datos_fiscales_de_empresa where empresa_id = $1', [
      e.cuenta.empresaId,
    ]);
    await inscribir(null);
    expect(venta!.regimen_iva).toBe('pequeno_contribuyente');
    expect(abierto.cuerpo.pideMotivoAlEntregar).toBe(true);
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_control_obligatorio');
    expect(conMotivo.cuerpo).toMatchObject({
      ...{ numeroImpreso: pedido.numeroImpreso, total: pedido.total, motivoDeControl: 'contingencia' },
    });
  });

  it('un «pedido sin entrega» de una empresa que ya no está inscrita no pide motivo', async () => {
    const clienteId = await nuevoCliente(e, 'Ya No Inscrita');
    await inscribir('5300002');
    const pedido = await vender(e, deCien(e, '40.00', pedidoCon(clienteId, { motivoDeControl: 'pedido_sin_entrega' })));
    await inscribir(null);

    const abierto = await e.vendedor.get(`${VENTAS}/${pedido.id}`);
    const entregado = await entregar(pedido.id);

    expect(abierto.cuerpo.pideMotivoAlEntregar).toBe(false);
    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
  });

  it('en una empresa inscrita, tomar un pedido pide su permiso', async () => {
    const vendedor = await crearPersona(entorno, e, {
      nombres: 'Sofia',
      permisos: ['ventas.crear', 'ventas.ver', 'ventas.vender-control', 'ventas.credito', 'cajas.ver'],
    });
    await darCaja(entorno, e, { usuarioId: vendedor.id, cajaIds: [e.cajaId] });
    const clienteId = await nuevoCliente(e, 'Sin Permiso De Pedido');
    await inscribir('5300002');

    const respuesta = await vendedor.cliente.post(VENTAS, ventaDe(e, deCien(e, '40.00', pedidoCon(clienteId))));

    await inscribir(null);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
  });

  it('el anticipo de un bien avisa solo a la inscrita; con factura obligatoria no queda pedido ni recibo', async () => {
    const sinInscripcion = await conAnticipo('Libreria Atitlan');
    await inscribir('5300002');
    const inscrita = await conAnticipo('Ferreteria Quetzal');
    await configurar('libro-de-ventas.anticipos.tratamiento', 'factura_obligatoria');
    const clienteId = await nuevoCliente(e, 'Anticipo Rechazado');

    const rechazado = await e.dueno.post(VENTAS, ventaDe(e, deCien(e, '40.00', pedidoCon(clienteId))));

    await configurar('libro-de-ventas.anticipos.tratamiento', 'aviso');
    await inscribir(null);
    expect(inscrita.pedido.avisos.join(' ')).toMatch(/factura/i);
    expect(sinInscripcion.pedido.avisos.join(' ')).not.toMatch(/factura/i);
    expect(rechazado.cuerpo.error.codigo).toBe('anticipo_sin_factura');
    expect(
      await comoPropietario(
        `select id from cuentas_por_cobrar.ventas where cliente_id = $1
         union all select id from cuentas_por_cobrar.cobros where cliente_id = $1`,
        [clienteId],
      ),
    ).toEqual([]);
  });
});

describe('con la caja apagada', () => {
  it('un pedido tomado con turno no se cobra hasta encenderla y abrir un turno', async () => {
    const { pedido } = await conAnticipo('Panaderia Cerrada');
    const funcionDeCaja = (encendida: boolean) => funciones(e.cuenta.empresaId, { caja: encendida });
    await funcionDeCaja(false);

    const respuesta = await entregar(pedido.id);

    await funcionDeCaja(true);
    expect(respuesta.cuerpo.error.mensaje).toContain('hay que encenderla y abrir un turno');
  });
});

describe('anulaciones', () => {
  it('un pago con dos recibos se anula entero desde cualquiera de ellos', async () => {
    const clienteId = await nuevoCliente(e, 'Dos Clases');
    await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));
    await comoPropietario(
      `insert into cuentas_por_cobrar.documentos
         (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
       values ($1, $2, 'saldo_inicial', 'cargo', 'factura', $3, 'F-77', $4, $4, 50, 50)`,
      [e.cuenta.empresaId, e.cuenta.cuentaId, clienteId, HOY],
    );
    const lineas = (await cargosDe(clienteId)).map(({ id }) => ({ cargoId: id, monto: '10.00' }));
    const pagado = await pagar(clienteId, lineas);
    expect(pagado.cuerpo.recibos, JSON.stringify(pagado.cuerpo)).toHaveLength(2);

    const anulado = await anularRecibo(pagado.cuerpo.recibos[0].cobroId, 2000);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(204);
    const ids = pagado.cuerpo.recibos.map((recibo: { cobroId: string }) => recibo.cobroId);
    expect(
      await comoPropietario(
        `select distinct estado, autorizacion_de_anulacion_id is not null autorizado
           from cuentas_por_cobrar.cobros where id = any($1)`,
        [ids],
      ),
    ).toEqual([{ estado: 'anulado', autorizado: true }]);
  });

  it('una venta con un abono recibido en otra caja no se anula', async () => {
    const clienteId = await nuevoCliente(e, 'Otra Caja');
    const venta = await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));
    const otra = await e.dueno.post(CAJAS, { nombre: 'Caja dos', localidadId: null, bodegaId: null, activa: true });
    const turno = await abrirTurno(e, '0.00', otra.cuerpo.id);
    const [cargo] = await cargosDe(clienteId);
    expect((await pagar(clienteId, [{ cargoId: cargo!.id, monto: '10.00' }], turno)).estado).toBe(201);

    expect((await anular(e, venta)).cuerpo.error.codigo).toBe('venta_con_abonos');
  });

  it('cobrar y anular a la vez un recibo de un turno cerrado deja las dos cosas bien', async () => {
    const clienteId = await nuevoCliente(e, 'A La Vez');
    await vender(e, deCien(e, '', { clienteId, condicion: 'credito' }));
    const [cargo] = await cargosDe(clienteId);
    const primero = await pagar(clienteId, [{ cargoId: cargo!.id, monto: '10.00' }]);
    await cerrarTurno(e.turnoId);
    const turnoB = await abrirTurno(e, '100.00');

    const [otro, anulado] = await Promise.all([
      pagar(clienteId, [{ cargoId: cargo!.id, monto: '20.00' }], turnoB),
      anularRecibo(primero.cuerpo.recibos[0].cobroId, 1000, { turnoId: turnoB }),
    ]);

    expect([otro.estado, anulado.estado], JSON.stringify([otro.cuerpo, anulado.cuerpo])).toEqual([201, 204]);
    expect((await e.dueno.get(`${PAGOS}/clientes/${clienteId}/cargos`)).cuerpo.saldo).toBe('80.00');
  });
});
