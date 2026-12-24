/** Ventas y cobros de la finca: sus compradores, sus productos, la forma de venta y la caja directa. Sin turnos. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear, q } from '../comunes.js';
import { nitDeDemo, telefonoDeDemo } from '../identidades.js';
import { ARTICULOS, COMPRADORES, PRECIOS } from './datos.js';
import type { VentasDeLaFinca } from './finca.js';

const RUTA = '/api/cuentas-por-cobrar';
const DIRECCION = 'Zacapa, Zacapa';
const PRECIO_DE: Readonly<Record<string, number>> = { MAIZ: PRECIOS.maiz, SILO: PRECIOS.silo, PAP: PRECIOS.papaya };

/** Ninguno es agente de retención: la finca paga ella misma todo su 5 %. */
async function compradores(duena: ClienteDeDemo): Promise<Map<string, string>> {
  const creados = new Map<string, string>();
  for (const [i, { clave, nombre }] of COMPRADORES.entries()) {
    const tercero = await crear(duena, '/api/terceros', {
      ...{ tipo: 'juridica', razonSocial: `${nombre} (ejemplo)`, nit: nitDeDemo(41 + i), direccion: DIRECCION },
      ...{ telefono: telefonoDeDemo(41 + i), papel: { tipo: 'cliente', clase: 'directo' } },
    });
    const ficha = await duena.get<{ cliente: { id: string } }>(`/api/terceros/${tercero}`);
    creados.set(clave, ficha.cliente.id);
  }
  return creados;
}

async function productos(duena: ClienteDeDemo, articulos: Map<string, string>): Promise<Map<string, string>> {
  const creados = new Map<string, string>();
  for (const { codigo, nombre, tipo } of ARTICULOS) {
    if (tipo !== 'producto_terminado') continue;
    const producto = { nombre, codigo, tipo: 'articulo', articuloId: articulos.get(codigo), descarga: 'existencia' };
    const precio = { precio: q(PRECIO_DE[codigo]!), claseFiscal: 'gravada' };
    creados.set(codigo, await crear(duena, `${RUTA}/productos`, { ...producto, ...precio }));
  }
  return creados;
}

async function cajaDirecta(duena: ClienteDeDemo, bodegaId: string): Promise<string> {
  const cajas = await duena.get<{ id: string; nombre: string; clase: string }[]>(`${RUTA}/cajas`);
  const directa = cajas.find(({ clase }) => clase === 'directa')!;
  await duena.put(`${RUTA}/cajas/${directa.id}`, { nombre: directa.nombre, localidadId: null, bodegaId });
  return directa.id;
}

export async function configurarVentas(
  duena: ClienteDeDemo,
  { articulos, bodegaId }: { articulos: Map<string, string>; bodegaId: string },
): Promise<VentasDeLaFinca> {
  await duena.put(`${RUTA}/funciones`, {
    ...{ caja: false, credito: true, cartera: true, controlDeExistencias: true },
    motivo: 'La finca vende de contado y al crédito, sin caja de mostrador',
  });
  const medios = await duena.get<{ id: string; claveDeSistema: string | null }[]>(`${RUTA}/medios-de-pago`);
  const formaId = await crear(duena, `${RUTA}/formas`, {
    ...{ nombre: 'Venta de finca', tituloDelComprobante: 'Comprobante de venta', plantilla: 'ticket_80' },
    ...{ admiteCredito: true, prefijo: 'CV' },
  });
  return {
    formaId,
    efectivoId: medios.find(({ claveDeSistema }) => claveDeSistema === 'efectivo')!.id,
    productos: await productos(duena, articulos),
    cajaDirectaId: await cajaDirecta(duena, bodegaId),
    clientes: await compradores(duena),
  };
}
