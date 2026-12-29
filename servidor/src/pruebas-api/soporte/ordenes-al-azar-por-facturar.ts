/** Las órdenes al azar sobre lo recibido sin factura, con las que se prueba que un mes cerrado no cambia. */
import { expect } from 'vitest';
import { dia, devolver, anularDevolucion, ligarEnElMes, sacar } from './escenario-de-cierres-por-facturar.js';
import { HOY } from './escenario-de-documentos.js';
import { bien, CON_IVA, cuerpoDeLiga, RUTA_LIGAS, type EscenarioDeLigas } from './escenario-de-ligas.js';
import { anotar, cuerpoDeEntrada, RUTA_POR_FACTURAR } from './escenario-de-por-facturar.js';
import type { EscenarioDeRecepciones } from './escenario-de-recepciones.js';

/** Números al azar repetibles (generador congruencial). */
function azar(semilla: number) {
  let estado = semilla;
  const siguiente = (tope: number) => {
    estado = (estado * 48271) % 2147483647;
    return Math.floor((estado / 2147483647) * tope);
  };
  return { entero: siguiente, uno: <T>(lista: readonly T[]) => lista[siguiente(lista.length)] };
}

interface Historia {
  l: EscenarioDeLigas;
  e: EscenarioDeRecepciones;
  articuloId: string;
  al: ReturnType<typeof azar>;
  entradas: { id: string; movimientoId: string | null }[];
  devoluciones: string[];
  ligas: string[];
}

type Respuesta = { estado: number; cuerpo: any };
type Orden = (h: Historia) => Promise<Respuesta | null>;

const fechaAlAzar = ({ al }: Historia) => al.uno([dia(2), dia(10), dia(20), dia(28), HOY])!;
const cantidadAlAzar = ({ al }: Historia) => String(1 + al.entero(8));

async function anotarAlAzar(h: Historia): Promise<Respuesta> {
  const monto = h.al.entero(5) === 0 ? null : String(2000 + h.al.entero(9000));
  const renglones = [{ articuloId: h.articuloId, cantidad: String(10 + h.al.entero(30)), monto }];
  const cuerpo = cuerpoDeEntrada(h.e, renglones, { fecha: fechaAlAzar(h) });
  const respuesta = await h.l.propietario.post(RUTA_POR_FACTURAR, cuerpo);
  if (respuesta.estado === 201)
    h.entradas.push({ id: respuesta.cuerpo.id, movimientoId: respuesta.cuerpo.porFacturar[0]?.movimientoId ?? null });
  return respuesta;
}

async function devolverAlAzar(h: Historia): Promise<Respuesta | null> {
  const entrada = h.al.uno(h.entradas.filter((x) => x.movimientoId));
  if (!entrada) return null;
  const datos = { movimientoId: entrada.movimientoId!, cantidad: cantidadAlAzar(h), fecha: fechaAlAzar(h) };
  const respuesta = await devolver(h.l, entrada.id, datos);
  if (respuesta.estado < 300) h.devoluciones.push(respuesta.cuerpo.id);
  return respuesta;
}

async function ligarAlAzar(h: Historia): Promise<Respuesta | null> {
  const entrada = h.al.uno(h.entradas.filter((x) => x.movimientoId));
  if (!entrada) return null;
  const cantidad = cantidadAlAzar(h);
  const fecha = h.al.uno([dia(12), dia(20), dia(28), HOY])!;
  const total = (Number(cantidad) * (200 + h.al.entero(150))).toFixed(2);
  const factura = await h.l.factura(h.e, [total], { ...CON_IVA, fechaEmision: fecha, fechaRecepcion: fecha });
  const datos = { movimientoId: entrada.movimientoId!, cantidad, motivo: 'Precio' };
  const respuesta = await h.l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos));
  if (respuesta.estado < 300) h.ligas.push(respuesta.cuerpo.ligaId);
  return respuesta;
}

async function darDeBajaAlAzar(h: Historia): Promise<Respuesta | null> {
  const entrada = h.al.uno(h.entradas.filter((x) => x.movimientoId));
  if (!entrada) return null;
  return h.l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/bajas`, {
    ...{ claveDeIdempotencia: crypto.randomUUID(), fecha: fechaAlAzar(h) },
    ...{ claseDeBaja: 'bonificacion', motivo: 'De regalo', soporte: 'Vale' },
    renglones: [{ movimientoDeEntradaId: entrada.movimientoId, cantidad: cantidadAlAzar(h) }],
  });
}

async function deshacerBajaAlAzar(h: Historia): Promise<Respuesta | null> {
  const entrada = h.al.uno(h.entradas);
  if (!entrada) return null;
  const baja = h.al.uno(((await h.l.detalle(entrada.id)).bajas ?? []) as { bajaId: string }[]);
  if (!baja) return null;
  return h.l.propietario.post(`${RUTA_POR_FACTURAR}/bajas/${baja.bajaId}/anular`, { motivo: 'No era' });
}

const desligarAlAzar: Orden = async (h) => {
  const liga = h.al.uno(h.ligas);
  return liga ? h.l.propietario.post(`${RUTA_LIGAS}/${liga}/anular`, { motivo: 'Otra factura' }) : null;
};

const anularDevolucionAlAzar: Orden = async (h) => {
  const id = h.al.uno(h.devoluciones);
  return id ? anularDevolucion(h.l, id) : null;
};

const anularEntradaAlAzar: Orden = async (h) => {
  const entrada = h.al.uno(h.entradas);
  return entrada ? h.l.propietario.post(`${RUTA_POR_FACTURAR}/${entrada.id}/anular`, { motivo: 'Se anotó mal' }) : null;
};

const completarPrecioAlAzar: Orden = async (h) => {
  const entrada = h.al.uno(h.entradas.filter((x) => !x.movimientoId));
  if (!entrada) return null;
  const { sinPrecio } = await h.l.detalle(entrada.id);
  const precios = (sinPrecio as { orden: number }[]).map(({ orden }) => ({ orden, monto: '5000.00' }));
  const respuesta = await h.l.propietario.put(`${RUTA_POR_FACTURAR}/${entrada.id}/precio`, { precios });
  if (respuesta.estado < 300) entrada.movimientoId = respuesta.cuerpo.porFacturar[0]?.movimientoId ?? null;
  return respuesta;
};

const sacarAlAzar: Orden = (h) =>
  sacar(h.l, h.e, { articuloId: h.articuloId, cantidad: cantidadAlAzar(h), fecha: fechaAlAzar(h) });

/** Las órdenes que agregan; las repetidas salen más. */
export const ORDENES_QUE_AGREGAN: readonly Orden[] = [
  ...[anotarAlAzar, sacarAlAzar, sacarAlAzar, devolverAlAzar, devolverAlAzar],
  ...[ligarAlAzar, ligarAlAzar, darDeBajaAlAzar, completarPrecioAlAzar],
];

/** Después del cierre, además las que deshacen: son las que podrían cambiar el mes cerrado. */
export const ORDENES: readonly Orden[] = [
  ...ORDENES_QUE_AGREGAN,
  ...[desligarAlAzar, deshacerBajaAlAzar, anularEntradaAlAzar],
  ...[anularDevolucionAlAzar, anularDevolucionAlAzar, anularDevolucionAlAzar, anularDevolucionAlAzar],
];

/** Ejecuta una orden: puede rechazarse, pero nunca fallar. */
export async function ordenar(h: Historia, orden: Orden): Promise<Respuesta | null> {
  const respuesta = await orden(h);
  if (respuesta) expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(500);
  return respuesta;
}

/** Lo que siempre pasa antes del cierre, para que cada historia tenga un reparto que descontó una devolución. */
export async function empezar(l: EscenarioDeLigas, semilla: number): Promise<Historia> {
  const e = await l.proveedor('pequeno_contribuyente');
  const articuloId = await l.articulo();
  const vacia = { entradas: [], devoluciones: [], ligas: [] };
  const h: Historia = { l, e, articuloId, al: azar(semilla), ...vacia };
  const entrada = await anotar(e, [{ articuloId, cantidad: '40', monto: '11200.00' }], { fecha: dia(1) });
  const movimientoId = entrada.porFacturar[0].movimientoId as string;
  h.entradas.push({ id: entrada.id, movimientoId });
  await bien(sacar(l, e, { articuloId, cantidad: String(5 + h.al.entero(25)), fecha: dia(3) }));
  const devuelta = await bien(devolver(l, entrada.id, { movimientoId, cantidad: '3', fecha: HOY }));
  h.devoluciones.push(devuelta.id);
  h.ligas.push((await ligarEnElMes(l, e, movimientoId).then((liga) => liga.ligaId)) as string);
  return h;
}
