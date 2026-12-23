import { beforeAll, describe, expect, it } from 'vitest';
import { hashDeAutorizacionDeVenta } from '../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { aceptarDevolucion } from './soporte/aceptar-devolucion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  AUTORIZACIONES,
  CAJAS,
  P,
  prepararVentas,
  TURNOS,
  VENTAS,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();

let e: EscenarioDeVentas;
let anulador: ClienteApi;
let propietario: string;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'VentasCerradas');
  await comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  anulador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Ana',
    apellidos: 'Anula',
    permisos: ['ventas.anular', 'ventas.anular-turno-cerrado', 'ventas.ver', 'cajas.ver'].map((p) => `${P}.${p}`),
  });
  propietario = (await e.cuenta.propietario.get('/api/sesion')).cuerpo.usuario.usuario as string;
  const asignador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Asignadora',
    apellidos: 'Cajas',
    permisos: [`${P}.cajas.asignar`],
  });
  const { id } = (await anulador.get('/api/sesion')).cuerpo.usuario;
  await asignador.put(`${CAJAS}/accesos/${id}`, { cajaIds: [e.cajaId] });
});

const cerrarTurnos = () =>
  comoPropietario(
    `update cuentas_por_cobrar.turnos set estado = 'cerrado', cerrado_en = now(), foto_de_cierre = '{}'::jsonb
     where caja_id = $1 and estado = 'abierto'`,
    [e.cajaId],
  );

const abrirTurno = async (fondoInicial: string) => {
  const turno = await e.cuenta.propietario.post(TURNOS, { cajaId: e.cajaId, fondoInicial });
  expect(turno.estado, JSON.stringify(turno.cuerpo)).toBe(201);
  return turno.cuerpo.id as string;
};

const vendidoEn = async (turnoId: string) => {
  const [fila] = await comoPropietario<{ total: string }>(
    `select coalesce(sum(monto), 0)::text total from cuentas_por_cobrar.pagos_de_venta where turno_id = $1 and vigente`,
    [turnoId],
  );
  return fila!.total;
};

const devoluciones = (turnoId: string) =>
  comoPropietario<{ monto: string }>(
    `select monto::text from cuentas_por_cobrar.movimientos_de_caja where turno_id = $1 and tipo = 'devolucion'`,
    [turnoId],
  );

async function autorizar(
  accion: 'anular_venta' | 'aceptar_devolucion',
  { referencia, monto, usuario }: { referencia: string; monto: number; usuario: string },
) {
  const respuesta = await anulador.post(AUTORIZACIONES, {
    cajaId: e.cajaId,
    accion,
    delPasado: accion === 'anular_venta',
    usuario,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: (monto / 100).toFixed(2),
    hashDeOperacion: hashDeAutorizacionDeVenta({ accion, cajaId: e.cajaId, referencia, montoEnCentavos: monto }),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.autorizacionId as string;
}

const anular = async (ventaId: string, cambios: Record<string, unknown> = {}) =>
  anulador.post(`${VENTAS}/${ventaId}/anular`, {
    motivo: 'Se cobró dos veces',
    autorizacionId: await autorizar('anular_venta', {
      referencia: ventaId,
      monto: 5000,
      usuario: e.usuarioDelEncargado,
    }),
    ...cambios,
  });

const aceptar = (turnoId: string, documentoId: string, centavos: number) =>
  aceptarDevolucion(anulador, {
    ...{ cajaId: e.cajaId, turnoId, documentoId, medioId: e.medios.efectivo, centavos },
    usuario: propietario,
  });

describe('anular una venta con dinero de un turno cerrado', () => {
  it('pide un turno abierto, efectivo y la aceptación; el cierre pasado no cambia', async () => {
    const venta = (await e.vendedor.post(VENTAS, ventaDe(e))).cuerpo;
    const antes = await vendidoEn(e.turnoId);
    await cerrarTurnos();

    expect((await anular(venta.id)).cuerpo.error.codigo).toBe('turno_de_devolucion_requerido');

    const turnoId = await abrirTurno('0.00');
    const ficha = await anulador.get(`${VENTAS}/${venta.id}/anulacion`);
    expect(ficha.cuerpo).toMatchObject({ delPasado: true, faltaPermiso: false, necesitaTurno: true, turnoId });

    const sinAceptar = await anular(venta.id);
    expect(sinAceptar.cuerpo.error.codigo).toBe('autorizacion_requerida');
    const sinEfectivo = await anular(venta.id, {
      autorizacionDeDevolucionId: await aceptar(turnoId, venta.id, 5000),
    });
    expect(sinEfectivo.cuerpo.error.codigo).toBe('efectivo_insuficiente_para_devolver');
    expect(sinEfectivo.cuerpo.error.mensaje).not.toMatch(/\d/);

    await comoPropietario('update cuentas_por_cobrar.turnos set fondo_inicial = 100 where id = $1', [turnoId]);
    const anulada = await anular(venta.id, { autorizacionDeDevolucionId: await aceptar(turnoId, venta.id, 5000) });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo.pagos).toEqual([expect.objectContaining({ vigente: true, devuelto: expect.anything() })]);
    expect(await devoluciones(turnoId)).toEqual([{ monto: '50.00' }]);
    expect(await vendidoEn(e.turnoId)).toBe(antes);
  });

  it('de un pedido sale como devolución solo lo que entró en el turno cerrado', async () => {
    const clienteId = (await registrarCliente(e.cuenta, 'Pedido Cerrado')).clienteId;
    await cerrarTurnos();
    await abrirTurno('100.00');
    const pedido = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        clienteId,
        entrega: 'pendiente',
        motivoDeControl: 'pedido_sin_entrega',
        pagos: [{ medioId: e.medios.efectivo, monto: '10.00' }],
        anticipo: { naturaleza: 'bien' },
      }),
    );
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    await cerrarTurnos();
    const turnoId = await abrirTurno('100.00');
    const entregada = await e.vendedor.post(`${VENTAS}/${pedido.cuerpo.id}/entregar`, {
      pagos: [{ medioId: e.medios.efectivo, monto: '40.00' }],
    });
    expect(entregada.estado, JSON.stringify(entregada.cuerpo)).toBe(200);

    const anulada = await anular(pedido.cuerpo.id, {
      autorizacionDeDevolucionId: await aceptar(turnoId, pedido.cuerpo.id, 1000),
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await devoluciones(turnoId)).toEqual([{ monto: '10.00' }]);
    expect(await vendidoEn(turnoId)).toBe('0');
    const [recibos] = await comoPropietario<{ n: string }>(
      `select count(*) n from cuentas_por_cobrar.cobros where venta_id = $1 and estado = 'vigente'`,
      [pedido.cuerpo.id],
    );
    expect(recibos!.n).toBe('0');
  });
});
