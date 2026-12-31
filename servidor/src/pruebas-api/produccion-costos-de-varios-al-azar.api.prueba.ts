/**
 * PRO-8d, propiedades: con lotes, costos que suben y bajan, ventas y anulaciones al azar, la suma de los costos es
 * siempre el costo total y el inventario cuadra al centavo con Contabilidad.
 */
import { describe, it } from 'vitest';
import { OPERACIONES, azarCon, cerrarLaCorrida, revisarTodo, type Corrida } from './soporte/azar-de-lotes-de-varios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { CANAL, prepararDespiece } from './soporte/escenario-de-lotes-de-varios.js';

const PASOS = 30;
const entorno = usarEntornoApi();

async function correr(semilla: number, nombre: string, aprobador: string) {
  const h = await armarHechosDeLotes(entorno, `azar${nombre}`, { aprobador });
  const d = await prepararDespiece(h.e, { salen: CANAL, normal: null });
  const corrida: Corrida = { h, d, azar: azarCon(semilla), lotes: [] };
  await OPERACIONES[0]!(corrida);
  for (let paso = 1; paso <= PASOS; paso += 1) {
    const operacion = corrida.azar.uno(OPERACIONES);
    await operacion(corrida);
    await revisarTodo(corrida, `semilla ${semilla}, paso ${paso}: ${operacion.name || 'poner al día'}`);
  }
  await cerrarLaCorrida(corrida);
}

describe('lotes de varios productos al azar', () => {
  it.each([
    [1, 'uno', 'Berta'],
    [2, 'dos', 'Carlos'],
    [3, 'tres', 'Dora'],
  ])('semilla %i: los costos suman el total y el inventario cuadra', { timeout: 180_000 }, correr);
});
