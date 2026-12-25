import { randomUUID } from 'node:crypto';
import {
  hashDeAutorizacionDeVenta,
  type AccionDeVenta,
} from '../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';
import type { Reclasificacion } from '../modulos/cuentas-por-cobrar/dominio/descarga-de-venta.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import {
  CONTRASENA_DE_PRUEBA,
  crearUsuarioConPermisos,
  darDeAltaCuenta,
  type CuentaDePrueba,
} from './soporte/escenarios.js';

export const P = 'cuentas-por-cobrar';
export const VENTAS = `/api/${P}/ventas`;
export const CAJAS = `/api/${P}/cajas`;
export const TURNOS = `/api/${P}/turnos`;
export const NUMERACIONES = `/api/${P}/numeraciones`;
export const AUTORIZACIONES = `/api/${P}/autorizaciones`;

/** Una cuenta con caja encendida, una caja con turno abierto, una forma, productos, medios y cuatro personas. */
export interface EscenarioDeVentas {
  cuenta: CuentaDePrueba;
  /** Vende con forma de control y ve su caja. */
  vendedor: ClienteApi;
  /** Solo tiene `ventas.crear`: no puede vender con forma de control. */
  sinControl: ClienteApi;
  /** Autoriza descuentos, anulaciones y retrofechas. */
  encargado: ClienteApi;
  usuarioDelEncargado: string;
  encargadoId: string;
  vendedorId: string;
  cajaId: string;
  turnoId: string;
  cajaDirectaId: string;
  formaId: string;
  numeracionId: string;
  productos: { corte: string; bien: string; combo: string };
  medios: { efectivo: string; tarjeta: string; cheque: string };
}

const sesion = async (cliente: ClienteApi) =>
  (await cliente.get('/api/sesion')).cuerpo.usuario as { id: string; usuario: string };

const producto = (nombre: string, cambios: Record<string, unknown>) => ({
  nombre,
  codigo: null,
  tipo: 'servicio',
  articuloId: null,
  descarga: null,
  precio: '50.00',
  categoriaDeVenta: null,
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
  ...cambios,
});

async function crearProductos(cuenta: CuentaDePrueba): Promise<EscenarioDeVentas['productos']> {
  const crear = async (datos: Record<string, unknown>) =>
    (await cuenta.propietario.post(`/api/${P}/productos`, datos)).cuerpo.id as string;
  const corte = await crear(producto('Corte de cabello', { precio: '50.00' }));
  const bien = await crear(producto('Repuesto', { tipo: 'bien_sin_existencia', precio: '20.00' }));
  const cafe = await crear(producto('Café', { precio: '8.00' }));
  const combo = await crear(
    producto('Desayuno', {
      tipo: 'combo',
      precio: '10.00',
      componentes: [
        { productoId: cafe, cantidad: '1' },
        { productoId: corte, cantidad: '1' },
      ],
    }),
  );
  return { corte, bien, combo };
}

async function mediosDePago(cuenta: CuentaDePrueba): Promise<EscenarioDeVentas['medios']> {
  const lista = (await cuenta.propietario.get(`/api/${P}/medios-de-pago`)).cuerpo as {
    id: string;
    claveDeSistema: string | null;
  }[];
  const de = (clave: string) => lista.find((medio) => medio.claveDeSistema === clave)!.id;
  return { efectivo: de('efectivo'), tarjeta: de('tarjeta'), cheque: de('cheque') };
}

/**
 * Deja listo todo lo que una venta necesita: la caja encendida, una caja con su turno abierto y asignada al vendedor y
 * al encargado, y una forma de control con su numeración general `CV`.
 */
export async function prepararVentas(
  entorno: EntornoApi,
  nombre: string,
  modulos: string[] = ['terceros', 'cuentas-por-cobrar'],
): Promise<EscenarioDeVentas> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre,
    usuario: `propietario${nombre.toLowerCase().replace(/[^a-z]/g, '')}`,
    modulos,
  });
  await comoPropietario(`update cuentas_por_cobrar.funciones_de_empresa set caja = true where empresa_id = $1`, [
    cuenta.empresaId,
  ]);
  const nuevo = (nombres: string, permisos: string[]) =>
    crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Ventas', permisos });
  const vendedor = await nuevo('Vera', [
    `${P}.ventas.crear`,
    `${P}.ventas.ver`,
    `${P}.ventas.vender-control`,
    `${P}.cajas.ver`,
    `${P}.ventas.anular`,
  ]);
  const sinControl = await nuevo('Silvio', [`${P}.ventas.crear`, `${P}.cajas.ver`]);
  const encargado = await nuevo('Elena', [
    `${P}.ventas.anular`,
    `${P}.ventas.descontar`,
    `${P}.ventas.retrofechar`,
    `${P}.ventas.anular-turno-cerrado`,
    `${P}.ventas.autorizar-vencido`,
    `${P}.cobros.directo`,
  ]);
  const asignador = await nuevo('Asigna', [`${P}.cajas.asignar`]);
  const cajaId = (
    await cuenta.propietario.post(CAJAS, { nombre: 'Caja uno', localidadId: null, bodegaId: null, activa: true })
  ).cuerpo.id as string;
  const turnoId = (await cuenta.propietario.post(TURNOS, { cajaId, fondoInicial: '100.00' })).cuerpo.id as string;
  const [vendedorId, sinControlId, encargadoId] = [
    (await sesion(vendedor)).id,
    (await sesion(sinControl)).id,
    (await sesion(encargado)).id,
  ];
  for (const id of [vendedorId, sinControlId, encargadoId]) {
    await asignador.put(`${CAJAS}/accesos/${id}`, { cajaIds: [cajaId] });
  }
  const forma = await cuenta.propietario.post(`/api/${P}/formas`, {
    nombre: 'Mostrador',
    activa: true,
    tituloDelComprobante: 'Comprobante de venta',
    plantilla: 'ticket_80',
    admiteCredito: false,
    aplicaATodasLasCajas: true,
    aplicaATodosLosUsuarios: true,
    cajas: [],
    usuarios: [],
    prefijo: 'CV',
  });
  const [directa] = await comoPropietario<{ id: string }>(
    `select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'`,
    [cuenta.empresaId],
  );
  const [numeracion] = await comoPropietario<{ id: string }>(
    `select id from cuentas_por_cobrar.numeraciones_de_control where empresa_id = $1 and forma_id = $2`,
    [cuenta.empresaId, forma.cuerpo.id],
  );
  return {
    cuenta,
    vendedor,
    sinControl,
    encargado,
    usuarioDelEncargado: (await sesion(encargado)).usuario,
    encargadoId,
    vendedorId,
    cajaId,
    turnoId,
    cajaDirectaId: directa!.id,
    formaId: forma.cuerpo.id,
    numeracionId: numeracion!.id,
    productos: await crearProductos(cuenta),
    medios: await mediosDePago(cuenta),
  };
}

/** Una venta de un corte de cabello (Q50.00) pagada en efectivo; cada prueba cambia solo lo suyo. */
export function ventaDe(escenario: EscenarioDeVentas, cambios: Record<string, unknown> = {}) {
  return {
    cajaId: escenario.cajaId,
    formaId: escenario.formaId,
    claveDeIdempotencia: randomUUID(),
    lineas: [{ productoId: escenario.productos.corte, cantidad: '1' }],
    pagos: [{ medioId: escenario.medios.efectivo, monto: '50.00' }],
    ...cambios,
  };
}

/** Pide la autorización de una segunda persona (el encargado) para una acción de una venta. */
export async function autorizarVenta(
  escenario: EscenarioDeVentas,
  datos: {
    accion: AccionDeVenta;
    cajaId?: string;
    referencia: string;
    montoEnCentavos: number | null;
    solicita?: ClienteApi;
    /** Al anular con merma o salida especial entra en la huella. */
    reclasificacion?: Reclasificacion | null;
    /** Al anular una venta con factura entra en la huella. */
    causa?: string | null;
  },
): Promise<string> {
  const cajaId = datos.cajaId ?? escenario.cajaId;
  const respuesta = await (datos.solicita ?? escenario.vendedor).post(AUTORIZACIONES, {
    cajaId,
    accion: datos.accion,
    usuario: escenario.usuarioDelEncargado,
    contrasena: CONTRASENA_DE_PRUEBA,
    monto: datos.montoEnCentavos === null ? null : (datos.montoEnCentavos / 100).toFixed(2),
    hashDeOperacion: hashDeAutorizacionDeVenta({
      accion: datos.accion,
      cajaId,
      referencia: datos.referencia,
      montoEnCentavos: datos.montoEnCentavos,
      reclasificacion: datos.reclasificacion,
      causa: datos.causa,
    }),
  });
  return respuesta.cuerpo.autorizacionId as string;
}

/** Fija el tope de cobro directo de la empresa del escenario, en quetzales (por omisión vale 0). */
export async function fijarTopeDeCobroDirecto(entorno: EntornoApi, empresaId: string, valor: number): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const cambio = await entorno.soporte.put(`/api/configuracion/${P}.cobros.tope_directo`, {
    nivel: 'empresa',
    valor,
    motivo: 'Prueba',
  });
  if (cambio.estado !== 204) throw new Error(`No se pudo fijar el tope: ${JSON.stringify(cambio.cuerpo)}`);
}
