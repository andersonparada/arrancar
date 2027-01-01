/** Operaciones al azar (con semilla) sobre lotes de varios productos, y lo que siempre tiene que cumplirse. */
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import { cuadreDelKardex } from './cuadre-del-kardex.js';
import { saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import {
  COSTOS,
  actualizacionesDe,
  comprarAtrasado,
  deshacer,
  ficha,
  ponerAlDia,
  vender,
} from './escenario-de-costos-de-varios.js';
import type { armarHechosDeLotes } from './escenario-de-hechos-de-lotes.js';
import { anotar, anular } from './escenario-de-lotes.js';
import { PESOS, loteDeVarios, type Despiece } from './escenario-de-lotes-de-varios.js';

type Hechos = Awaited<ReturnType<typeof armarHechosDeLotes>>;

/** Mulberry32: la misma semilla repite la misma corrida. */
export function azarCon(semilla: number) {
  let estado = semilla;
  const siguiente = () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const entero = (desde: number, hasta: number) => desde + Math.floor(siguiente() * (hasta - desde + 1));
  return { entero, uno: <T>(lista: readonly T[]) => lista[entero(0, lista.length - 1)]! };
}

export interface Corrida {
  h: Hechos;
  d: Despiece;
  azar: ReturnType<typeof azarCon>;
  lotes: string[];
}

/** Cada lote usa 480 libras y pesa entre un 90 % y un 100 % de lo del caso A. */
async function lote({ h, d, azar, lotes }: Corrida) {
  const salieron = Object.fromEntries(
    Object.entries(PESOS).map(([nombre, libras]) => [nombre, String((+libras * azar.entero(90, 100)) / 100)]),
  );
  await comprarAtrasado(h.e, d.base, ['480', `${azar.entero(2_000, 12_000)}.00`]);
  const datos = loteDeVarios(h.e, d, { salieron, cambios: { diferenciaConfirmada: true } });
  lotes.push((await anotar(h.e.cuenta.propietario, datos)).orden.id);
}

/** Sube o baja el promedio de la materia prima de los lotes ya anotados. */
const cambiarElCosto = ({ h, d, azar }: Corrida) =>
  comprarAtrasado(h.e, d.base, [String(azar.entero(100, 900)), `${azar.entero(1, 30_000)}.00`]);

async function venta({ h, d, azar }: Corrida) {
  const { estado } = await vender(h.e, azar.uno(Object.values(d.ids)), String(azar.entero(1, 40)));
  expect([201, 409, 422]).toContain(estado);
}

async function deshacerUna({ h, azar, lotes }: Corrida) {
  if (lotes.length === 0) return;
  const vigentes = (await actualizacionesDe(h.e, azar.uno(lotes))).filter((una) => una.estado === 'vigente');
  if (vigentes.length === 0) return;
  const { estado, cuerpo } = await deshacer(h.e, azar.uno(vigentes).id);
  expect(estado, JSON.stringify(cuerpo)).toBe(204);
}

async function anulacion({ h, azar, lotes }: Corrida) {
  if (lotes.length === 0) return;
  const id = azar.uno(lotes);
  const { estado, cuerpo } = await anular(h.e.cuenta.propietario, id);
  if (estado === 200) lotes.splice(lotes.indexOf(id), 1);
  else expect(cuerpo.error.codigo).toBe('producto_ya_usado');
}

export const OPERACIONES = [
  lote,
  cambiarElCosto,
  cambiarElCosto,
  venta,
  venta,
  ({ h }: Corrida) => ponerAlDia(h.e),
  ({ h }: Corrida) => ponerAlDia(h.e),
  deshacerUna,
  anulacion,
];

const centavos = (monto: string) => Math.round(+monto * 100);

/** La suma de los costos de los productos es el costo total del lote, con sus puestas al día. */
async function revisarLotes({ h, lotes }: Corrida, paso: string) {
  for (const id of lotes) {
    const cuerpo = await ficha(h.e, id);
    const { costos, productos } = cuerpo;
    expect(productos, `${paso} ${JSON.stringify(cuerpo)}`).toBeDefined();
    const suma = productos.reduce((total: number, p: { costo: string }) => total + centavos(p.costo), 0);
    expect(suma, paso).toBe(centavos(costos.costoActual));
  }
}

/** Lo que vale la bodega es lo que dicen las cuentas de inventario, al centavo (la 1.9 es la contraparte de las compras). */
async function revisarInventario({ h }: Corrida, paso: string) {
  const { empresaId } = h.e.cuenta;
  const [bodega] = await comoPropietario<{ valor: string }>(
    'select coalesce(sum(valor), 0)::text as valor from inventarios.saldos_de_articulos where empresa_id = $1',
    [empresaId],
  );
  const cuentas = await comoPropietario<{ id: string }>(
    `select id from contabilidad.cuentas where empresa_id = $1 and rubro = 'inventarios' and codigo <> '1.9'`,
    [empresaId],
  );
  let contabilidad = 0;
  for (const { id } of cuentas) contabilidad += await saldoDeLaCuenta(id);
  expect(contabilidad, paso).toBe(centavos(bodega!.valor));
  expect(await cuadreDelKardex(empresaId), paso).toEqual([]);
  expect(await h.hechosSinContabilizar(), paso).toEqual([]);
}

export async function revisarTodo(corrida: Corrida, paso: string) {
  await revisarLotes(corrida, paso);
  await revisarInventario(corrida, paso);
}

/** Al terminar no queda nada por poner al día. */
export async function cerrarLaCorrida(corrida: Corrida) {
  await ponerAlDia(corrida.h.e);
  const { pendientes } = (await corrida.h.e.cuenta.propietario.get(COSTOS)).cuerpo;
  expect(pendientes).toEqual([]);
  await revisarTodo(corrida, 'al final');
}
