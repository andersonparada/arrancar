import type {
  CausaDePerdida,
  ClaseDeProducto,
  ConsumoAnotado,
  DatosDeLote,
  PropuestaDeLote,
} from '../../servicios/lotes.api';
import { esMayor, restar, sinCeros, sumar } from '../cantidades';

/** Lo que respondió quien anota a «¿Qué pasó?». */
export type Respuesta = 'normal' | 'perdio' | null;

export interface FilaDeLote {
  renglonId: string;
  nombre: string;
  opciones: PropuestaDeLote['ingredientes'][number]['opciones'];
  articuloId: string;
  /** Lo que se sacó de la bodega, ya con lo que se haya echado a perder. */
  cantidad: string;
  perdida: string;
  causa: CausaDePerdida | null;
  respuesta: Respuesta;
}

export interface EdicionDeLote {
  claveDeCaptura: string;
  recetaId: string | null;
  fecha: string;
  bodegaDeInsumosId: string | null;
  bodegaDeProductoId: string | null;
  preparada: string;
  producida: string;
  danada: string;
  causaDelDanado: CausaDePerdida | null;
  respuestaDelRendimiento: Respuesta;
  sePerdioTodo: boolean;
  filas: FilaDeLote[];
  /** Lo que salió de una receta que da varios productos; vacío con un solo producto. */
  productos: ProductoEditado[];
  manoDeObra: string;
  gastosIndirectos: string;
  codigoDeLote: string;
  venceEl: string;
}

export interface ProductoEditado {
  articuloId: string;
  nombre: string;
  unidadId: string;
  unidadNombre: string;
  clase: ClaseDeProducto;
  /** No está en la receta: su clase la dice quien anota. */
  extra: boolean;
  buena: string;
  danada: string;
  causa: CausaDePerdida | null;
  /** Vacío toma el que propone la receta. */
  venceEl: string;
  venceElPropuesto: string | null;
  llevaVencimiento: boolean;
  librasPorUnidad: string | null;
  litrosPorUnidad?: string | null;
}

export function loteNuevo(claveDeCaptura: string, fecha: string): EdicionDeLote {
  return {
    ...{ claveDeCaptura, fecha, recetaId: null, bodegaDeInsumosId: null, bodegaDeProductoId: null },
    ...{ preparada: '', producida: '', danada: '', causaDelDanado: null, respuestaDelRendimiento: null },
    ...{
      sePerdioTodo: false,
      filas: [],
      productos: [],
      manoDeObra: '',
      gastosIndirectos: '',
      codigoDeLote: '',
      venceEl: '',
    },
  };
}

/** Lo bueno más lo dañado es justo lo preparado: no hay diferencia de rendimiento que explicar. */
export function cuadraElRendimiento({ preparada, producida, danada }: EdicionDeLote): boolean {
  const salio = sumar(producida, danada);
  return !esMayor(salio, preparada || '0') && !esMayor(preparada || '0', salio);
}

export const opcionDe = (fila: FilaDeLote) =>
  fila.opciones.find((opcion) => opcion.articuloId === fila.articuloId) ?? fila.opciones[0]!;

/** Lo que la receta dice que debía salir del artículo elegido. */
export const propuestaDe = (fila: FilaDeLote): string => sinCeros(opcionDe(fila).cantidad);

type Ingrediente = PropuestaDeLote['ingredientes'][number];

const principalDe = ({ opciones }: Ingrediente) => opciones.find((o) => o.principal) ?? opciones[0]!;

function filaNueva(ingrediente: Ingrediente): FilaDeLote {
  const principal = principalDe(ingrediente);
  return {
    ...{ renglonId: ingrediente.renglonId, nombre: ingrediente.nombre, opciones: ingrediente.opciones },
    ...{ articuloId: principal.articuloId, cantidad: sinCeros(principal.cantidad) },
    ...{ perdida: '', causa: null, respuesta: null },
  };
}

/** La cantidad que la persona escribió; `null` si dejó la propuesta. */
function cantidadCambiada(previa: FilaDeLote, anterior: PropuestaDeLote): string | null {
  const antes = anterior.ingredientes.find((i) => i.renglonId === previa.renglonId);
  const opcion = antes?.opciones.find((o) => o.articuloId === previa.articuloId);
  return opcion && previa.cantidad !== sinCeros(opcion.cantidad) ? previa.cantidad : null;
}

function filaDe(ingrediente: Ingrediente, previa: FilaDeLote | undefined, anterior: PropuestaDeLote | null) {
  const nueva = filaNueva(ingrediente);
  if (!previa || !anterior) return nueva;
  const elegida = ingrediente.opciones.find((o) => o.articuloId === previa.articuloId) ?? principalDe(ingrediente);
  return {
    ...nueva,
    ...{ articuloId: elegida.articuloId, perdida: previa.perdida, causa: previa.causa },
    cantidad: cantidadCambiada(previa, anterior) ?? sinCeros(elegida.cantidad),
  };
}

/** Lo que la receta propone para sueldos, gas y vencimiento; se conserva el vencimiento escrito. */
function datosPropuestos({ gastos, venceEl }: PropuestaDeLote, escrito: string) {
  return {
    manoDeObra: gastos?.manoDeObra ?? '',
    gastosIndirectos: gastos?.gastosIndirectos ?? '',
    venceEl: venceEl ?? escrito,
  };
}

/** Llena los ingredientes con lo propuesto; lo que la persona ya había cambiado se conserva. */
export function conPropuesta(
  edicion: EdicionDeLote,
  propuesta: PropuestaDeLote,
  anterior: PropuestaDeLote | null,
): EdicionDeLote {
  const misma = anterior?.recetaId === propuesta.recetaId ? anterior : null;
  const previas = new Map((misma ? edicion.filas : []).map((fila) => [fila.renglonId, fila]));
  return {
    ...edicion,
    preparada: misma ? edicion.preparada : sinCeros(propuesta.preparada),
    // Lo contestado sobre el rendimiento era de la otra receta.
    respuestaDelRendimiento: misma ? edicion.respuestaDelRendimiento : null,
    filas: propuesta.ingredientes.map((i) => filaDe(i, previas.get(i.renglonId), misma)),
    ...datosPropuestos(propuesta, misma ? edicion.venceEl : ''),
  };
}

/** Cambiar la cantidad o el artículo anula lo que se había respondido sobre el ingrediente. */
export const conCantidad = (fila: FilaDeLote, cantidad: string): FilaDeLote => ({ ...fila, cantidad, respuesta: null });

export function conArticulo(fila: FilaDeLote, articuloId: string): FilaDeLote {
  const cambiada = { ...fila, articuloId, respuesta: null };
  return { ...cambiada, cantidad: propuestaDe(cambiada) };
}

/** Lo que de verdad va al producto: lo sacado menos lo que se echó a perder. */
export const usadaDe = (fila: FilaDeLote, sePerdioTodo: boolean): string =>
  sePerdioTodo ? '0' : restar(fila.cantidad, fila.perdida);

const perdidaDe = (fila: FilaDeLote, sePerdioTodo: boolean): string =>
  sePerdioTodo ? fila.cantidad || '0' : fila.perdida || '0';

export function consumoDe(fila: FilaDeLote, sePerdioTodo: boolean): ConsumoAnotado {
  const perdida = perdidaDe(fila, sePerdioTodo);
  return {
    ...{ renglonId: fila.renglonId, articuloId: fila.articuloId, unidadId: opcionDe(fila).unidadId },
    ...{ usada: usadaDe(fila, sePerdioTodo), perdida },
    causa: esMayor(perdida, '0') ? fila.causa : null,
    diferenciaConfirmada: fila.respuesta !== null,
    nota: null,
  };
}

/** Sueldos y gas: nulo si no se pueden escribir o quedaron como se propusieron (el servidor pone lo propuesto). */
export function gasto(escrito: string, propuesto: string | undefined, sePerdioTodo: boolean): string | null {
  if (propuesto === undefined || sePerdioTodo) return null;
  return escrito === '' || Number(escrito) === Number(propuesto) ? null : escrito;
}

function salidaDe(edicion: EdicionDeLote) {
  const todo = edicion.sePerdioTodo;
  const danada = todo ? '0' : edicion.danada || '0';
  return {
    cantidadProducida: todo ? '0' : edicion.producida,
    cantidadDanada: danada,
    causaDelDanado: esMayor(danada, '0') ? edicion.causaDelDanado : null,
    diferenciaConfirmada: edicion.respuestaDelRendimiento !== null && !cuadraElRendimiento(edicion),
  };
}

/** Lo que se le manda al servidor; solo se llama cuando `faltaParaGuardar` no encontró nada. */
export function datosDeLote(edicion: EdicionDeLote, propuesta: PropuestaDeLote): DatosDeLote {
  const todo = edicion.sePerdioTodo;
  return {
    ...{ claveDeCaptura: edicion.claveDeCaptura, recetaId: edicion.recetaId!, fecha: edicion.fecha },
    bodegaDeInsumosId: edicion.bodegaDeInsumosId!,
    bodegaDeProductoId: edicion.bodegaDeProductoId!,
    cantidadPreparada: edicion.preparada,
    ...salidaDe(edicion),
    manoDeObra: gasto(edicion.manoDeObra, propuesta.gastos?.manoDeObra, todo),
    gastosIndirectos: gasto(edicion.gastosIndirectos, propuesta.gastos?.gastosIndirectos, todo),
    codigoDeLote: edicion.codigoDeLote.trim() || null,
    venceEl: edicion.venceEl || null,
    notaDeDiferencia: null,
    consumos: edicion.filas.map((fila) => consumoDe(fila, todo)),
  };
}
