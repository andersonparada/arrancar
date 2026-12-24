/**
 * VCJ-8, puntos 15 y 24: la venta directa con la caja apagada y tope Q0.00 (se autoriza lo recibido), sus recibos,
 * reportes y restricciones, dos vendedores y el aviso del efectivo fuera del turno.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { autorizarVenta, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  anular,
  auditoria,
  crearPersona,
  deCien,
  funciones,
  nuevoCliente,
  pedidoCon,
  prepararVcj8,
  vender,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioVcj8;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'DirectaAlCredito');
  await funciones(e.cuenta.empresaId, { caja: false });
});

const enLaDirecta = (cambios: Record<string, unknown> = {}) => ({ ...cambios, cajaId: e.cajaDirectaId });

const autorizarCobro = (referencia: string, centavos: number, solicita = e.dueno) =>
  autorizarVenta(e, {
    ...{ accion: 'cobro_directo_sobre_tope', cajaId: e.cajaDirectaId },
    ...{ referencia, montoEnCentavos: centavos, solicita },
  });

/** Vende en la directa autorizando lo que se recibe. */
async function venderEnDirecta(cambios: Record<string, unknown>, centavos: number) {
  const solicitud = ventaDe(e, enLaDirecta(cambios));
  const autorizacionDeCobroDirectoId = await autorizarCobro(solicitud.claveDeIdempotencia, centavos);
  return e.dueno.post(VENTAS, { ...solicitud, autorizacionDeCobroDirectoId });
}

const conBancos = (contratado: boolean) =>
  comoPropietario(
    contratado
      ? `insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, 'bancos') on conflict do nothing`
      : `delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'`,
    [e.cuenta.cuentaId],
  );

const saldo = async (clienteId: string) =>
  (await e.dueno.get(`/api/${P}/pagos/clientes/${clienteId}/cargos`)).cuerpo.saldo;

describe('venta directa mixta de Q100.00 con Q30.00 en efectivo', () => {
  it('autorizar el total no sirve; lo recibido sí, y eso dicen el recibo, la auditoría y los reportes', async () => {
    const clienteId = await nuevoCliente(e, 'Mixta Directa');
    const venta = deCien(e, '30.00', { clienteId, condicion: 'mixto' });

    const conElTotal = await venderEnDirecta(venta, 10_000);
    const vendida = await venderEnDirecta(venta, 3_000);

    expect(conElTotal.cuerpo.error.codigo).toBe('autorizacion_invalida');
    expect(vendida.estado, JSON.stringify(vendida.cuerpo)).toBe(201);
    expect(vendida.cuerpo.recibos).toEqual([expect.objectContaining({ monto: '30.00', forma: 'directo' })]);
    expect(await saldo(clienteId)).toBe('70.00');
    const [cargo] = await comoPropietario<{ total: string }>(
      'select total from cuentas_por_cobrar.documentos where venta_id = $1',
      [vendida.cuerpo.id],
    );
    expect(cargo!.total).toBe('100.00');
    const [rastro] = await auditoria(vendida.cuerpo.id);
    expect(rastro!.anterior.cobroDirecto).toMatchObject({ montoEnCentavos: 3000 });
    // Sin Bancos no hay dónde depositar: la lista de la ventana de depósito no se ofrece, pero el reporte sí.
    expect((await e.dueno.get(`/api/${P}/depositos-de-efectivo/pendientes`)).estado).toBe(403);
    const pendientes = await e.dueno.get(`/api/${P}/reportes/efectivo-sin-depositar`);
    expect(JSON.stringify(pendientes.cuerpo)).toContain('"30.00"');
    const cobrado = await e.dueno.get(`/api/${P}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`);
    expect(cobrado.estado, JSON.stringify(cobrado.cuerpo)).toBe(200);
    expect(JSON.stringify(cobrado.cuerpo)).toContain('"30.00"');
    // Lo que ya tiene recibo directo no sale otra vez como venta de contado sin caja (CXC-DG-A, hallazgo de VCJ-7).
    expect(cobrado.cuerpo.contadoSinCaja).toMatchObject({ total: '0.00', ventas: [] });
  });

  it('un crédito sin pago no pide autorización', async () => {
    const clienteId = await nuevoCliente(e, 'Fiado Directo');

    const venta = await vender(e, enLaDirecta(deCien(e, '', { clienteId, condicion: 'credito' })));

    expect(venta).toMatchObject({ condicion: 'credito', pagos: [], recibos: [] });
  });

  it('con Bancos solo entra efectivo, y el recibo directo de la venta se deposita', async () => {
    const clienteId = await nuevoCliente(e, 'Con Bancos');
    const enEfectivo = await venderEnDirecta(deCien(e, '30.00', { clienteId, condicion: 'mixto' }), 3_000);
    await conBancos(true);
    const rechazada = await venderEnDirecta(
      deCien(e, '', {
        ...{ clienteId, condicion: 'mixto' },
        pagos: [{ medioId: e.medios.tarjeta, monto: '30.00', referencia: 'T-9' }],
      }),
      3_000,
    );
    const cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de la directa');

    const deposito = await e.dueno.post(`/api/${P}/depositos-de-efectivo`, {
      ...{ cuentaBancariaId, montoDepositado: '30.00' },
      cobroIds: [enEfectivo.cuerpo.recibos[0].cobroId],
    });

    await conBancos(false);
    expect(rechazada.cuerpo.error.codigo).toBe('cobro_directo_no_disponible');
    expect(deposito.estado, JSON.stringify(deposito.cuerpo)).toBe(201);
  });
});

describe('pedido en la venta directa, con dos vendedores', () => {
  const vendedorDe = async (nombres: string) =>
    crearPersona(entorno, e, {
      nombres,
      permisos: [
        'ventas.crear',
        'ventas.ver',
        'ventas.vender-control',
        'ventas.vender-sin-turno',
        'ventas.anular',
        'cajas.ver',
      ],
    });

  it('uno toma el pedido, otro lo entrega y cobra, y quien lo tomó lo anula todo', async () => {
    const [ana, beto] = [await vendedorDe('Ana'), await vendedorDe('Beto')];
    const clienteId = await nuevoCliente(e, 'Dos Vendedores');
    const solicitud = ventaDe(e, enLaDirecta(deCien(e, '40.00', pedidoCon(clienteId))));
    const conAnticipo = await autorizarCobro(solicitud.claveDeIdempotencia, 4_000, ana.cliente);
    const pedido = await ana.cliente.post(VENTAS, { ...solicitud, autorizacionDeCobroDirectoId: conAnticipo });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const id = pedido.cuerpo.id as string;
    // Sin la directa asignada, otro vendedor no ve el pedido.
    expect((await beto.cliente.get(`${VENTAS}/${id}`)).estado).toBe(404);
    await comoPropietario(
      'insert into cuentas_por_cobrar.accesos_a_cajas (empresa_id, usuario_id, caja_id) values ($1, $2, $3)',
      [e.cuenta.empresaId, beto.id, e.cajaDirectaId],
    );

    const autorizacionDeCobroDirectoId = await autorizarCobro(id, 6_000, beto.cliente);
    const entregado = await beto.cliente.post(`${VENTAS}/${id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '60.00' }],
      autorizacionDeCobroDirectoId,
    });

    expect(entregado.estado, JSON.stringify(entregado.cuerpo)).toBe(200);
    expect(entregado.cuerpo.avisos).not.toContain('Guarde este efectivo aparte: no es del turno.');
    const anulada = await anular(
      e,
      { id, total: '100.00' },
      {
        cambios: { devolucion: { recibio: 'Cliente' } },
        solicita: ana.cliente,
        cajaId: e.cajaDirectaId,
      },
    );
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(
      await comoPropietario(
        `select id from cuentas_por_cobrar.pagos_de_venta where venta_id = $1 and vigente
         union all select id from cuentas_por_cobrar.cobros where venta_id = $1 and estado = 'vigente'`,
        [id],
      ),
    ).toEqual([]);
  });

  it('terminado con la caja encendida, avisa que ese efectivo no es del turno', async () => {
    const clienteId = await nuevoCliente(e, 'Se Encendio La Caja');
    const pedido = await venderEnDirecta(deCien(e, '40.00', pedidoCon(clienteId)), 4_000);
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    await funciones(e.cuenta.empresaId, { caja: true });
    const autorizacionDeCobroDirectoId = await autorizarCobro(pedido.cuerpo.id, 6_000);

    const entregado = await e.dueno.post(`${VENTAS}/${pedido.cuerpo.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '60.00' }],
      autorizacionDeCobroDirectoId,
    });

    await funciones(e.cuenta.empresaId, { caja: false });
    expect(entregado.cuerpo.avisos).toContain('Guarde este efectivo aparte: no es del turno.');
  });
});

describe('lo que la base exige de una devolución directa', () => {
  it.each([
    ['referencia_de_devolucion', 61, 'pagos_de_venta_referencia_de_devolucion_larga'],
    ['recibio_la_devolucion', 101, 'pagos_de_venta_recibio_la_devolucion_largo'],
  ])('%s tiene un largo máximo y uno válido se acepta', async (columna, largo, restriccion) => {
    const cambiar = (texto: string) =>
      comoPropietario(
        `update cuentas_por_cobrar.pagos_de_venta set ${columna} = $2
          where id = (select id from cuentas_por_cobrar.pagos_de_venta
                       where empresa_id = $1 and clase_de_caja = 'directa' and not vigente limit 1) returning id`,
        [e.cuenta.empresaId, texto],
      );

    await expect(cambiar('x'.repeat(largo))).rejects.toMatchObject({ constraint: restriccion });
    expect(await cambiar('Válido')).toHaveLength(1);
  });

  it('un recibo de la cartera no dice de qué venta si no es de caja ni directo', async () => {
    const cambio = comoPropietario(
      `update cuentas_por_cobrar.cobros
          set forma = 'solo_retenciones', monto = 0, medio = null, pago_de_venta_id = null
        where id = (select id from cuentas_por_cobrar.cobros
                     where empresa_id = $1 and forma = 'directo' and venta_id is not null limit 1)`,
      [e.cuenta.empresaId],
    );

    await expect(cambio).rejects.toMatchObject({ constraint: 'cobros_venta_segun_forma' });
  });
});
