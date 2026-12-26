import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { AccionDeVenta } from '../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  AUTORIZACIONES,
  autorizarVenta,
  CAJAS,
  P,
  prepararVentas,
  TURNOS,
  VENTAS,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';

export const PAGOS = `/api/${P}/pagos`;

/**
 * El escenario de VCJ-8: cartera y crédito encendidos, la forma admite crédito, el propietario vende, cobra y anula, y
 * una segunda persona autoriza todo lo que las ventas piden.
 */
export interface EscenarioVcj8 extends EscenarioDeVentas {
  dueno: ClienteApi;
  usuarioDelDueno: string;
}

export const funciones = (empresaId: string, cambios: Record<string, boolean>) =>
  comoPropietario(
    `update cuentas_por_cobrar.funciones_de_empresa set ${Object.keys(cambios)
      .map((nombre, i) => `${nombre} = $${i + 2}`)
      .join(', ')} where empresa_id = $1`,
    [empresaId, ...Object.values(cambios)],
  );

export interface PersonaNueva {
  nombres: string;
  permisos: string[];
}

export async function crearPersona(entorno: EntornoApi, e: EscenarioDeVentas, { nombres, permisos }: PersonaNueva) {
  const cliente = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres,
    apellidos: 'Ventas',
    permisos: permisos.map((permiso) => `${P}.${permiso}`),
  });
  const { id, usuario } = (await cliente.get('/api/sesion')).cuerpo.usuario;
  return { cliente, id: id as string, usuario: usuario as string };
}

export interface CajasDeUnUsuario {
  usuarioId: string;
  cajaIds: string[];
}

export async function darCaja(entorno: EntornoApi, e: EscenarioDeVentas, { usuarioId, cajaIds }: CajasDeUnUsuario) {
  // Solo letras, y las suficientes: con pocas, dos asignadores de la misma cuenta chocaban en el nombre de su rol.
  const letras = randomUUID()
    .replaceAll('-', '')
    .replace(/\d/g, (cifra) => 'ghijklmnop'[Number(cifra)]!)
    .slice(0, 12);
  const asignador = await crearPersona(entorno, e, { nombres: `Asigna${letras}`, permisos: ['cajas.asignar'] });
  await asignador.cliente.put(`${CAJAS}/accesos/${usuarioId}`, { cajaIds });
}

export async function prepararVcj8(entorno: EntornoApi, nombre: string, modulos?: string[]): Promise<EscenarioVcj8> {
  const e = await prepararVentas(entorno, nombre, modulos);
  await funciones(e.cuenta.empresaId, { cartera: true, credito: true });
  await comoPropietario('update cuentas_por_cobrar.formas_de_venta set admite_credito = true where id = $1', [
    e.formaId,
  ]);
  const autoriza = await crearPersona(entorno, e, {
    nombres: 'Ramona',
    permisos: [
      'ventas.anular',
      'ventas.anular-turno-cerrado',
      'ventas.exceder-limite',
      'pagos.anular',
      'pagos.anular-turno-cerrado',
      'cobros.directo',
      'cajas.ver',
    ],
  });
  await darCaja(entorno, e, { usuarioId: autoriza.id, cajaIds: [e.cajaId] });
  const dueno = e.cuenta.propietario;
  const usuarioDelDueno = (await dueno.get('/api/sesion')).cuerpo.usuario.usuario as string;
  return { ...e, dueno, usuarioDelDueno, vendedor: dueno, usuarioDelEncargado: autoriza.usuario };
}

export const nuevoCliente = async (e: EscenarioDeVentas, nombre: string) =>
  (await registrarCliente(e.cuenta, nombre)).clienteId;

export async function vender(e: EscenarioDeVentas, cambios: Record<string, unknown> = {}) {
  const respuesta = await e.vendedor.post(VENTAS, ventaDe(e, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

/** Dos cortes a Q50.00: Q100.00, pagados en efectivo con el monto dado. */
export const deCien = (e: EscenarioDeVentas, monto = '100.00', cambios: Record<string, unknown> = {}) => ({
  lineas: [{ productoId: e.productos.corte, cantidad: '2' }],
  pagos: monto ? [{ medioId: e.medios.efectivo, monto }] : [],
  ...cambios,
});

export const pedidoCon = (clienteId: string, extra: Record<string, unknown> = {}) => ({
  clienteId,
  entrega: 'pendiente',
  motivoDeControl: 'pedido_sin_entrega',
  anticipo: { naturaleza: 'bien' },
  ...extra,
});

export interface OpcionesDeAnulacion {
  cambios?: Record<string, unknown>;
  solicita?: ClienteApi;
  cajaId?: string;
}

export async function anular(
  e: EscenarioDeVentas,
  venta: { id: string; total: string },
  { cambios = {}, solicita = e.vendedor, cajaId = e.cajaId }: OpcionesDeAnulacion = {},
) {
  const sinCaja = cajaId === e.cajaDirectaId;
  const conPartes = sinCaja ? { ...cambios, devolucion: await devolucionCompleta(venta.id, cambios) } : cambios;
  const autorizacionId = sinCaja
    ? await autorizarAnulacionSinCaja(e, venta.id, { solicita, cambios: conPartes })
    : await autorizarVenta(e, {
        accion: 'anular_venta' satisfies AccionDeVenta,
        cajaId,
        referencia: venta.id,
        montoEnCentavos: Math.round(Number(venta.total) * 100),
        solicita,
      });
  return solicita.post(`${VENTAS}/${venta.id}/anular`, { motivo: 'Error de registro', autorizacionId, ...conPartes });
}

/** Lo que se dijo de la devolución y, si falta, cada pago con el mismo medio con que entró. */
export async function devolucionCompleta(ventaId: string, cambios: Record<string, unknown>) {
  const dicha = (cambios['devolucion'] ?? {}) as Record<string, unknown>;
  return { partes: await partesDeLaVenta(ventaId), ...dicha };
}

/** En la venta sin caja la huella la calcula el servidor con la anulación tal como se va a hacer. */
export async function autorizarAnulacionSinCaja(
  e: EscenarioDeVentas,
  ventaId: string,
  { solicita, cambios }: { solicita: ClienteApi; cambios: Record<string, unknown> },
): Promise<string> {
  const { motivo = 'Error de registro', mercaderia = null, devolucion = null } = cambios;
  const respuesta = await solicita.post(AUTORIZACIONES, {
    ...{ cajaId: e.cajaDirectaId, accion: 'anular_venta', usuario: e.usuarioDelEncargado },
    ...{ contrasena: CONTRASENA_DE_PRUEBA, anulacionDeVenta: { ventaId, motivo, mercaderia, devolucion } },
  });
  return respuesta.cuerpo.autorizacionId as string;
}

/** Las partes de la devolución de una venta sin caja: cada pago vigente con el mismo medio con que entró. */
export async function partesDeLaVenta(ventaId: string, cambios: Record<string, unknown> = {}) {
  const pagos = await comoPropietario<{ id: string; efectivo: boolean; clave: string | null }>(
    `select p.id, m.es_efectivo as efectivo, m.clave_de_sistema as clave from cuentas_por_cobrar.pagos_de_venta p
     join cuentas_por_cobrar.medios_de_pago m on m.id = p.medio_id
     where p.venta_id = $1 and p.vigente and not exists (select 1 from cuentas_por_cobrar.cobros c
       where c.venta_id = p.venta_id and c.creado_en = p.creado_en and c.estado = 'rechazado'
         and c.referencia is not distinct from p.referencia) order by p.id`,
    [ventaId],
  );
  return pagos.map(({ id, efectivo, clave }) => ({
    pagoId: id,
    devueltoCon: efectivo ? 'efectivo' : clave === 'cheque' ? 'mismo_cheque' : 'otro',
    ...(efectivo || clave === 'cheque' ? {} : { referencia: 'D-1' }),
    ...cambios,
  }));
}

export const cerrarTurno = (turnoId: string) =>
  comoPropietario(
    `update cuentas_por_cobrar.turnos set estado = 'cerrado', cerrado_en = now(), foto_de_cierre = '{}'::jsonb
     where id = $1`,
    [turnoId],
  );

export async function abrirTurno(e: EscenarioDeVentas, fondoInicial: string, cajaId = e.cajaId) {
  const turno = await e.cuenta.propietario.post(TURNOS, { cajaId, fondoInicial });
  expect(turno.estado, JSON.stringify(turno.cuerpo)).toBe(201);
  return turno.cuerpo.id as string;
}

export const eventos = async (nombre: string, clave: string, valor: string) =>
  (
    await comoPropietario<{ datos: Record<string, unknown> }>(
      `select datos from core.registro_de_eventos where nombre = $1 and datos->>'${clave}' = $2 order by numero`,
      [`cuentas-por-cobrar.${nombre}`, valor],
    )
  ).map((fila) => fila.datos);

export const auditoria = (registroId: string) =>
  comoPropietario<{ recurso: string; accion: string; motivo: string | null; anterior: Record<string, unknown> }>(
    'select recurso, accion, motivo, anterior from core.auditoria where registro_id = $1 order by creado_en',
    [registroId],
  );
