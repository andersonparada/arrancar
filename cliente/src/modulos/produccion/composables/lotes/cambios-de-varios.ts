import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { esCantidad, esPositiva, restar } from '../cantidades';
import type { EdicionDeLote, FilaDeLote, ProductoEditado } from './edicion-de-lote';
import { conMateria, materiaDe } from './lote-de-varios';

/**
 * Para cuánta materia prima se pide lo demás: la usada, sin lo derramado, como la cuenta el servidor. Si se perdió
 * toda, lo perdido es la tanda.
 */
export function paraCuantos(edicion: EdicionDeLote, actual: PropuestaDeLote): string {
  const { preparada, sePerdioTodo } = edicion;
  const perdida = materiaDe(edicion, actual)?.perdida ?? '';
  if (sePerdioTodo || !esCantidad(preparada) || !esCantidad(perdida)) return preparada;
  const usada = restar(preparada, perdida);
  return esPositiva(usada) ? usada : preparada;
}

/** La materia prima manda: cambiar su cantidad recalcula lo demás y lo derramado cambia lo aprovechado. */
function conMateriaCambiada(antes: EdicionDeLote, ahora: EdicionDeLote, fila: FilaDeLote): EdicionDeLote {
  const previa = antes.filas.find((f) => f.renglonId === fila.renglonId);
  if (fila.cantidad !== previa?.cantidad) return conMateria(ahora, fila.renglonId, fila.cantidad);
  return fila.perdida !== previa.perdida ? sinLoContestado(ahora) : ahora;
}

/** Un ingrediente cambiado en la lista; si es la materia prima, su cantidad sigue mandando en lo demás. */
export function conFilaCambiada(edicion: EdicionDeLote, fila: FilaDeLote, materiaId?: string): EdicionDeLote {
  const antes = edicion.filas.find((f) => f.renglonId === fila.renglonId);
  const esMateria = fila.renglonId === materiaId;
  const otroArticulo = esMateria && fila.articuloId !== antes?.articuloId;
  const nueva = otroArticulo ? { ...fila, cantidad: edicion.preparada } : fila;
  const filas = edicion.filas.map((f) => (f.renglonId === fila.renglonId ? nueva : f));
  const cambiada = { ...edicion, filas };
  return esMateria ? conMateriaCambiada(edicion, cambiada, nueva) : cambiada;
}

/** «Así sale normalmente» ya no vale para otras cifras; «se perdió» sigue pidiendo anotarlas. */
const sinLoContestado = (edicion: EdicionDeLote): EdicionDeLote =>
  edicion.respuestaDelRendimiento === 'perdio' ? edicion : { ...edicion, respuestaDelRendimiento: null };

/** Lo anotado que cambia lo aprovechado; con «se perdió», anotar lo dañado es justo lo que se pidió. */
function loSalido(productos: ProductoEditado[], conDanado: boolean): string {
  return productos
    .map((p) => [p.articuloId, p.buena, conDanado ? p.danada : ''])
    .filter(([, buena, danada]) => buena || danada)
    .join('|');
}

/** Lo que salió, como objeto nuevo; lo contestado sobre el rendimiento no vale para otras cifras. */
export function conProductos(edicion: EdicionDeLote, productos: ProductoEditado[]): EdicionDeLote {
  const conDanado = edicion.respuestaDelRendimiento !== 'perdio';
  const igual = loSalido(edicion.productos, conDanado) === loSalido(productos, conDanado);
  return { ...edicion, productos, respuestaDelRendimiento: igual ? edicion.respuestaDelRendimiento : null };
}
