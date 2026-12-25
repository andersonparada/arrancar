/**
 * Ventas y cobros del comercio: el tope del cobro directo, la forma de venta, los productos y las cajas. La historia
 * entra por la caja directa; la caja del mostrador se enciende al final (`encenderLaCaja`).
 */
import type { ClienteDeDemo } from '../cliente.js';
import { ARTICULOS, TOPE_DEL_COBRO_DIRECTO } from './datos.js';
import { crear, q, type ActoresDelComercio, type Catalogos, type VentasDelComercio } from './tienda.js';

const RUTA = '/api/cuentas-por-cobrar';
const MOTIVO_DEL_TOPE = 'Cubre la venta diaria; lo mayor lo autoriza otra persona';

/** La configuración de la empresa solo la cambia soporte (`configuracion.gestionar`). */
async function fijarElTope(soporte: ClienteDeDemo, empresaId: string): Promise<void> {
  await soporte.put('/api/sesion/empresa-activa', { empresaId });
  await soporte.put('/api/configuracion/cuentas-por-cobrar.cobros.tope_directo', {
    nivel: 'empresa',
    valor: TOPE_DEL_COBRO_DIRECTO / 100,
    motivo: MOTIVO_DEL_TOPE,
  });
}

async function productos(dueno: ClienteDeDemo, catalogos: Catalogos): Promise<Map<string, string>> {
  const { articulos, conceptoDeBienId: conceptoDeIngresoId } = catalogos;
  const creados = new Map<string, string>();
  for (const { codigo, nombre, precio } of ARTICULOS) {
    const producto = { nombre, codigo, tipo: 'articulo', articuloId: articulos.get(codigo), descarga: 'existencia' };
    const venta = { precio: q(precio), claseFiscal: 'gravada', conceptoDeIngresoId };
    const id = await crear(dueno, `${RUTA}/productos`, { ...producto, ...venta });
    creados.set(codigo, id);
  }
  return creados;
}

/** La caja directa descarga de la bodega de la tienda. Devuelve su identificador. */
async function prepararLaCajaDirecta(dueno: ClienteDeDemo, bodegaId: string): Promise<string> {
  const cajas = await dueno.get<{ id: string; nombre: string; clase: string }[]>(`${RUTA}/cajas`);
  const directa = cajas.find(({ clase }) => clase === 'directa')!;
  await dueno.put(`${RUTA}/cajas/${directa.id}`, { nombre: directa.nombre, localidadId: null, bodegaId });
  return directa.id;
}

export async function configurarVentas(
  { dueno, soporte }: ActoresDelComercio,
  catalogos: Catalogos,
): Promise<VentasDelComercio> {
  await fijarElTope(soporte, catalogos.empresaId);
  const medios = await dueno.get<{ id: string; claveDeSistema: string | null }[]>(`${RUTA}/medios-de-pago`);
  const formaId = await crear(dueno, `${RUTA}/formas`, {
    nombre: 'Mostrador',
    tituloDelComprobante: 'Comprobante de venta',
    plantilla: 'ticket_80',
    admiteCredito: true,
    prefijo: 'CV',
  });
  return {
    formaId,
    efectivoId: medios.find(({ claveDeSistema }) => claveDeSistema === 'efectivo')!.id,
    productos: await productos(dueno, catalogos),
    cajaDirectaId: await prepararLaCajaDirecta(dueno, catalogos.bodegaId),
  };
}

/** La caja del mostrador y su bodega para la cajera, y la función de caja encendida: el turno se abre en vivo. */
export async function encenderLaCaja({ dueno, cajera }: ActoresDelComercio, { bodegaId }: Catalogos): Promise<void> {
  const caja = { nombre: 'Caja del mostrador', localidadId: null, bodegaId };
  const cajaId = await crear(dueno, `${RUTA}/cajas`, caja);
  const { usuario } = await cajera.get<{ usuario: { id: string } }>('/api/sesion');
  await dueno.put(`${RUTA}/cajas/accesos/${usuario.id}`, { cajaIds: [cajaId] });
  await dueno.put(`/api/inventarios/bodegas/accesos/${usuario.id}`, { bodegaIds: [bodegaId] });
  await dueno.put(`${RUTA}/funciones`, {
    caja: true,
    credito: true,
    cartera: true,
    controlDeExistencias: true,
    motivo: 'La ferretería empieza a vender con turnos de caja',
  });
}
