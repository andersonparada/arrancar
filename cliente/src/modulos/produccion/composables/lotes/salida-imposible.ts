import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { esPositiva, sinCeros } from '../cantidades';
import { enFrase, unidadSegun } from '@/modulos/core/utilidades/unidades';
import type { EdicionDeLote, FilaDeLote, ProductoEditado } from './edicion-de-lote';
import { materiaDe, salidaDeProducto, salio } from './lote-de-varios';

/**
 * Lo más que se cree que pesa un litro de lo que entra y lo que se supone que pesa uno de lo que sale. Van holgados
 * para no dudar de lo normal: solo se avisa de lo que a todas luces no cabe.
 */
const LIBRAS_POR_LITRO_QUE_ENTRA = 2.5;
const LIBRAS_POR_LITRO_QUE_SALE = 2.2;

interface Medidas {
  librasPorUnidad?: string | null;
  litrosPorUnidad?: string | null;
}

/** Lo que pesa, más o menos, esa cantidad; nulo si no se mide ni en peso ni en volumen. */
function librasAproximadas(cantidad: string, medidas: Medidas, porLitro: number): number | null {
  if (medidas.librasPorUnidad) return Number(cantidad) * Number(medidas.librasPorUnidad);
  if (medidas.litrosPorUnidad) return Number(cantidad) * Number(medidas.litrosPorUnidad) * porLitro;
  return null;
}

const opcionElegida = (fila: FilaDeLote) => fila.opciones.find((o) => o.articuloId === fila.articuloId);

const entradaDe = (fila: FilaDeLote): number | null =>
  librasAproximadas(fila.cantidad || '0', opcionElegida(fila) ?? {}, LIBRAS_POR_LITRO_QUE_ENTRA);

const texto = (cantidad: string, unidad: string, nombre: string): string =>
  `${sinCeros(cantidad)} ${unidadSegun(cantidad, unidad)} de ${enFrase(nombre)}`;

const enUnaLista = (partes: string[]): string =>
  partes.length === 1 ? partes[0]! : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;

function explicacion(materia: FilaDeLote, salieron: ProductoEditado[]): string {
  const opcion = opcionElegida(materia)!;
  const usado = texto(materia.cantidad, opcion.unidadNombre, opcion.articuloNombre);
  const anotado = salieron.map((p) => texto(salidaDeProducto(p), p.unidadNombre, p.nombre));
  return `Parece demasiado: usó ${usado} y anotó ${enUnaLista(anotado)}. Revise las cantidades.`;
}

/**
 * Cuando no todo se pesa, el servidor no puede rechazar un lote imposible (285 libras de queso de 100 litros de
 * leche): aquí se compara por aproximación y se pide confirmar. Nulo si cabe o si no hay con qué comparar.
 */
export function salidaImposible(edicion: EdicionDeLote, propuesta: PropuestaDeLote | null): string | null {
  if (!propuesta || edicion.sePerdioTodo) return null;
  const materia = materiaDe(edicion, propuesta);
  if (!materia || !esPositiva(materia.cantidad || '0') || entradaDe(materia) === null) return null;
  const salieron = edicion.productos.filter(salio);
  const entro = edicion.filas.reduce((suma, fila) => suma + (entradaDe(fila) ?? 0), 0);
  const sale = salieron.reduce(
    (suma, p) => suma + (librasAproximadas(salidaDeProducto(p), p, LIBRAS_POR_LITRO_QUE_SALE) ?? 0),
    0,
  );
  return sale - entro > 0.01 ? explicacion(materia, salieron) : null;
}
