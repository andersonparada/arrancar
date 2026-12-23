import { expect } from 'vitest';
import {
  reclasificacionDe,
  type DestinoDeLaMercaderia,
} from '../modulos/cuentas-por-cobrar/dominio/descarga-de-venta.js';
import {
  AUTORIZACIONES,
  autorizarVenta,
  CAJAS,
  P,
  prepararVentas,
  VENTAS,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearArticulo, crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearReferencias, type ReferenciasDeArticulo } from './inventarios.soporte.js';

export const PRODUCTOS = `/api/${P}/productos`;

/** Ventas con Inventarios: la caja con turno descarga de una bodega que el vendedor ve. */
export interface EscenarioConDescarga extends EscenarioDeVentas {
  referencias: ReferenciasDeArticulo;
  bodegaId: string;
}

export async function prepararDescarga(
  entorno: EntornoApi,
  nombre: string,
  modulosExtra: string[] = [],
): Promise<EscenarioConDescarga> {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios', 'cuentas-por-cobrar', ...modulosExtra];
  const ventas = await prepararVentas(entorno, nombre, modulos);
  const referencias = await crearReferencias(ventas.cuenta.propietario);
  const bodegaId = await crearBodega(ventas.cuenta.propietario);
  const e = { ...ventas, referencias, bodegaId };
  await ponerBodegaEnLaCaja(e, e.cajaId, 'Caja uno');
  await darAccesoALaBodega(e);
  return e;
}

export const darAccesoALaBodega = (e: EscenarioConDescarga) =>
  comoPropietario(`insert into inventarios.accesos_a_bodegas (bodega_id, usuario_id, empresa_id) values ($1, $2, $3)`, [
    e.bodegaId,
    e.vendedorId,
    e.cuenta.empresaId,
  ]);

export const quitarAccesoALaBodega = (e: EscenarioConDescarga) =>
  comoPropietario(`delete from inventarios.accesos_a_bodegas where usuario_id = $1`, [e.vendedorId]);

export const ponerBodegaEnLaCaja = (e: EscenarioConDescarga, cajaId: string, nombre: string) =>
  e.cuenta.propietario.put(`${CAJAS}/${cajaId}`, { nombre, localidadId: null, bodegaId: e.bodegaId, activa: true });

let consecutivo = 0;

/** Un producto de Q10.00; cada prueba dice solo lo que cambia. */
export async function crearProducto(e: EscenarioConDescarga, cambios: Record<string, unknown>): Promise<string> {
  consecutivo += 1;
  const respuesta = await e.cuenta.propietario.post(PRODUCTOS, {
    nombre: `Refresco ${consecutivo}`,
    codigo: null,
    tipo: 'articulo',
    articuloId: null,
    descarga: null,
    precio: '10.00',
    categoriaDeVenta: null,
    conceptoDeIngresoId: null,
    claseFiscal: 'gravada',
    activo: true,
    componentes: [],
    ...cambios,
  });
  expect(respuesta.cuerpo).toMatchObject({ nombre: `Refresco ${consecutivo}` });
  return respuesta.cuerpo.id as string;
}

/** Entra existencia de un artículo a Q2.00 la unidad. */
export async function ingresar(
  e: EscenarioConDescarga,
  datos: { articuloId: string; cantidad: number; loteId?: string; fecha?: string },
): Promise<void> {
  const { fecha = HOY, cantidad, ...renglon } = datos;
  const respuesta = await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha,
    renglones: [{ ...renglon, cantidad: String(cantidad), costoTotal: `${cantidad * 2}.00` }],
  });
  expect(respuesta.estado).toBe(201);
}

/** Un artículo con su producto de Q10.00 y, si se pide, existencia. */
export async function articuloALaVenta(e: EscenarioConDescarga, existencia: number) {
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias);
  if (existencia > 0) await ingresar(e, { articuloId, cantidad: existencia });
  return { articuloId, productoId: await crearProducto(e, { articuloId }) };
}

/** Dos unidades de cada producto, a Q10.00. */
export const vender = (e: EscenarioConDescarga, productos: string[], cambios: Record<string, unknown> = {}) =>
  e.vendedor.post(
    VENTAS,
    ventaDe(e, {
      lineas: productos.map((productoId) => ({ productoId, cantidad: '2' })),
      pagos: [{ medioId: e.medios.efectivo, monto: `${productos.length * 20}.00` }],
      ...cambios,
    }),
  );

export const existenciaDe = async (articuloId: string) =>
  Number(
    (
      await comoPropietario<{ total: string }>(
        `select coalesce(sum(cantidad), 0)::text as total from inventarios.existencias where articulo_id = $1`,
        [articuloId],
      )
    )[0]!.total,
  );

export const salidasDe = (ventaId: string) =>
  comoPropietario<{ id: string; estado: string }>(
    `select id, estado from inventarios.documentos where documento_de_origen_id = $1 and clase = 'salida_por_venta'`,
    [ventaId],
  );

export const estados = (venta: { lineas: { estadoDeDescarga: string }[] }) =>
  venta.lineas.map((linea) => linea.estadoDeDescarga);

export async function anular(
  e: EscenarioConDescarga,
  venta: { id: string; total: string },
  { mercaderia, quien = e.vendedor }: { mercaderia?: Record<string, unknown>; quien?: ClienteApi } = {},
) {
  const autorizacionId = await autorizarVenta(e, {
    accion: 'anular_venta',
    referencia: venta.id,
    montoEnCentavos: Math.round(Number(venta.total) * 100),
    solicita: quien,
    reclasificacion: reclasificacionDe((mercaderia ?? null) as DestinoDeLaMercaderia | null),
  });
  return quien.post(`${VENTAS}/${venta.id}/anular`, { motivo: 'Se cobró mal', autorizacionId, mercaderia });
}

/** Pide a la encargada que autorice sacar un lote vencido: el servidor calcula la huella y el monto. */
export async function autorizarVencido(
  e: EscenarioConDescarga,
  vencidos: Record<string, unknown>,
  { quien = e.vendedor, cajaId = e.cajaId }: { quien?: ClienteApi; cajaId?: string } = {},
) {
  return quien.post(AUTORIZACIONES, {
    cajaId,
    accion: 'vender_lote_vencido',
    usuario: e.usuarioDelEncargado,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: null,
    vencidos,
  });
}
/** Permisos directos de la cuenta, para quien anula o autoriza una venta con merma o salida especial. */
export const darPermiso = (e: EscenarioConDescarga, usuarioId: string, permiso: string) =>
  comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
    e.cuenta.cuentaId,
    usuarioId,
    permiso,
  ]);

export const quitarPermiso = (e: EscenarioConDescarga, usuarioId: string, permiso: string) =>
  comoPropietario('delete from core.usuario_permisos where cuenta_id = $1 and usuario_id = $2 and permiso = $3', [
    e.cuenta.cuentaId,
    usuarioId,
    permiso,
  ]);

/** La consulta de control de VCJ-4j: ventas anuladas con una salida por venta vigente sin compensar. */
export const anuladasConSalidaVigente = (empresaId: string) =>
  comoPropietario(
    `select v.id, d.numero from cuentas_por_cobrar.ventas v
       join inventarios.documentos d
         on d.empresa_id = v.empresa_id and d.clase = 'salida_por_venta' and d.estado = 'vigente'
        and d.modulo_de_origen = 'cuentas-por-cobrar' and (d.documento_de_origen_id = v.id or d.documento_de_origen_id in
              (select l.id from cuentas_por_cobrar.lineas_de_venta l where l.venta_id = v.id))
      where v.empresa_id = $1 and v.estado = 'anulada' and exists (
        select 1 from inventarios.movimientos m
         where m.documento_id = d.id and m.vigente and m.tipo = 'salida'
           and -m.cantidad > coalesce((select sum(e.cantidad) from inventarios.movimientos e
                 where e.movimiento_de_origen_id = m.id and e.vigente and e.tipo = 'entrada'), 0))`,
    [empresaId],
  );

/** La huella de anular por merma sin causa concreta, para pedir la autorización a mano. */
export const huellaDeMerma = (venta: { id: string; total: string }) => ({
  accion: 'anular_venta' as const,
  referencia: venta.id,
  montoEnCentavos: Math.round(Number(venta.total) * 100),
  reclasificacion: { causa: 'merma' as const, causaConcreta: 'sin_causa_exceptuada' as const },
});

/** Anula por merma con una autorización ya pedida (no gasta otra). */
export const anularConMerma = (
  e: EscenarioConDescarga,
  venta: { id: string },
  { autorizacionId, quien = e.vendedor }: { autorizacionId: string; quien?: ClienteApi },
) =>
  quien.post(`${VENTAS}/${venta.id}/anular`, {
    motivo: 'Se cobró mal',
    autorizacionId,
    mercaderia: { volvio: false, causa: 'merma' },
  });
