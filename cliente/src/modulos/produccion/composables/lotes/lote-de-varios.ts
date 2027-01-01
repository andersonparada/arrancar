import type { DatosDeLote, ProductoAnotado, PropuestaDeLote } from '../../servicios/lotes.api';
import { aDiezmilesimas, deDiezmilesimas, esCantidad, esMayor, esPositiva, sinCeros, sumar } from '../cantidades';
import {
  consumoDe,
  conPropuesta,
  gasto,
  opcionDe,
  type EdicionDeLote,
  type FilaDeLote,
  type ProductoEditado,
} from './edicion-de-lote';
import { falta, faltaDeLaFila, faltaDeLosDatos, primera, type Falta, type Revision } from './falta-para-guardar';
import type { DiferenciasPorExplicar } from './que-paso';

type Propuesto = NonNullable<PropuestaDeLote['productos']>[number];
type Otro = NonNullable<PropuestaDeLote['otrosArticulos']>[number];

const SIN_ESCRIBIR = { buena: '', danada: '', causa: null, venceEl: '' };

const filaDeProducto = (p: Propuesto): ProductoEditado => ({
  ...{ articuloId: p.articuloId, nombre: p.articuloNombre, unidadId: p.unidadId, unidadNombre: p.unidadNombre },
  ...{ clase: p.clase, extra: false, ...SIN_ESCRIBIR, venceElPropuesto: p.venceEl },
  ...{ llevaVencimiento: p.llevaVencimiento, librasPorUnidad: p.librasPorUnidad ?? null },
  litrosPorUnidad: p.litrosPorUnidad ?? null,
});

/** Algo que salió y no estaba en la receta. */
export const productoExtra = (articulo: Otro): ProductoEditado => ({
  ...filaDeProducto({ ...articulo, clase: 'principal', venceEl: null }),
  extra: true,
});

/** La lista de la receta, con lo ya escrito y lo agregado de la vez anterior. */
function productosDe(propuesta: PropuestaDeLote, previos: ProductoEditado[]): ProductoEditado[] {
  const escritos = new Map(previos.map((p) => [p.articuloId, p]));
  const deReceta = (propuesta.productos ?? []).map((p) => {
    const nueva = filaDeProducto(p);
    const previa = escritos.get(p.articuloId);
    if (!previa) return nueva;
    const { buena, danada, causa, venceEl } = previa;
    return { ...nueva, buena, danada, causa, venceEl };
  });
  return [...deReceta, ...previos.filter((p) => p.extra)];
}

export const materiaDe = ({ filas }: EdicionDeLote, propuesta: PropuestaDeLote): FilaDeLote | undefined => {
  const base = propuesta.ingredientes.find((i) => i.esBase);
  return filas.find((fila) => fila.renglonId === base?.renglonId);
};

/** Con qué se dice lo aprovechado: el primer principal de la receta, que es con el que compara el servidor. */
export function nombresDeAprovechamiento({ productos }: EdicionDeLote, materia: FilaDeLote | undefined) {
  const opcion = materia && opcionDe(materia);
  const primero = productos.find((p) => p.clase === 'principal' && !p.extra);
  return {
    ...nombresDeMateria(opcion),
    unidadDeProducto: primero ? primero.unidadNombre : 'unidad',
    producto: primero ? primero.nombre : 'producto',
  };
}

const nombresDeMateria = (opcion: ReturnType<typeof opcionDe> | undefined) =>
  opcion
    ? { unidad: opcion.unidadNombre, materia: opcion.articuloNombre }
    : { unidad: 'unidad', materia: 'materia prima' };

/** Lo usado de la materia prima es lo que manda: de él salen las cantidades de lo demás. */
export function conMateria(edicion: EdicionDeLote, renglonId: string, cantidad: string): EdicionDeLote {
  const filas = edicion.filas.map((f) => (f.renglonId === renglonId ? { ...f, cantidad, respuesta: null } : f));
  return { ...edicion, filas, preparada: cantidad, respuestaDelRendimiento: null };
}

/** Como `conPropuesta`, pero la materia prima y los pesos empiezan vacíos: nadie adivina lo que pesó. */
export function conPropuestaDeVarios(
  edicion: EdicionDeLote,
  propuesta: PropuestaDeLote,
  anterior: PropuestaDeLote | null,
): EdicionDeLote {
  const misma = anterior?.recetaId === propuesta.recetaId;
  const usada = misma ? edicion.preparada : '';
  const llena = conPropuesta(edicion, propuesta, anterior);
  const materia = materiaDe(llena, propuesta);
  return {
    ...llena,
    preparada: usada,
    filas: llena.filas.map((f) => (f === materia ? { ...f, cantidad: usada } : f)),
    productos: productosDe(propuesta, misma ? edicion.productos : []),
    venceEl: '',
  };
}

export const salidaDeProducto = (p: ProductoEditado): string => sumar(p.buena, p.danada);
export const salio = (p: ProductoEditado): boolean => esPositiva(salidaDeProducto(p));
export const venceDe = (p: ProductoEditado): string => p.venceEl || p.venceElPropuesto || '';

function anotado(p: ProductoEditado): ProductoAnotado {
  const danada = p.danada || '0';
  return {
    ...{ articuloId: p.articuloId, unidadId: p.unidadId, clase: p.extra ? p.clase : null },
    ...{ cantidadBuena: p.buena || '0', cantidadDanada: danada },
    causaDelDanado: esPositiva(danada) ? p.causa : null,
    venceEl: venceDe(p) || null,
  };
}

/** Lo que se le manda al servidor; solo se llama cuando `faltaDeVarios` no encontró nada. */
export function datosDeVarios(edicion: EdicionDeLote, propuesta: PropuestaDeLote): DatosDeLote {
  const todo = edicion.sePerdioTodo;
  return {
    ...{ claveDeCaptura: edicion.claveDeCaptura, recetaId: edicion.recetaId!, fecha: edicion.fecha },
    bodegaDeInsumosId: edicion.bodegaDeInsumosId!,
    bodegaDeProductoId: edicion.bodegaDeProductoId!,
    ...{ cantidadPreparada: null, cantidadProducida: null, cantidadDanada: '0', causaDelDanado: null },
    manoDeObra: gasto(edicion.manoDeObra, propuesta.gastos?.manoDeObra, todo),
    gastosIndirectos: gasto(edicion.gastosIndirectos, propuesta.gastos?.gastosIndirectos, todo),
    codigoDeLote: edicion.codigoDeLote.trim() || null,
    ...{ venceEl: null, notaDeDiferencia: null },
    diferenciaConfirmada: edicion.respuestaDelRendimiento !== null,
    consumos: edicion.filas.map((fila) => consumoDe(fila, todo)),
    productos: todo ? [] : edicion.productos.filter(salio).map(anotado),
  };
}

function revisionesDeProducto(p: ProductoEditado): Revision[] {
  const campo = `producto-${p.articuloId}`;
  const mal = [p.buena, p.danada].some((v) => v !== '' && !esCantidad(v));
  const conPeso = !mal && salio(p);
  return [
    [campo, mal, `Revise la cantidad de «${p.nombre}».`],
    [campo, conPeso && esPositiva(p.danada) && !p.causa, `Elija por qué se dañó «${p.nombre}».`],
    [campo, conPeso && p.llevaVencimiento && !venceDe(p), `Elija cuándo vence «${p.nombre}».`],
  ];
}

function faltaDeLosProductos(edicion: EdicionDeLote): Falta | null {
  if (edicion.sePerdioTodo) return null;
  const mala = primera(edicion.productos.flatMap(revisionesDeProducto));
  if (mala) return mala;
  if (edicion.productos.some((p) => p.clase === 'principal' && salio(p))) return null;
  return falta('productos', 'Anote al menos un producto principal.');
}

export function faltaDeVarios(edicion: EdicionDeLote, propuesta: PropuestaDeLote | null): Falta | null {
  if (!edicion.recetaId || !propuesta) return falta('recetaId', 'Elija qué preparó.');
  const materia = materiaDe(edicion, propuesta);
  if (materia && (!esCantidad(materia.cantidad) || !esPositiva(materia.cantidad))) {
    return falta('preparada', `Escriba cuánto usó de ${materia.nombre}.`);
  }
  const deFilas = edicion.filas.map((fila) => faltaDeLaFila(fila, edicion.sePerdioTodo)).find(Boolean);
  return deFilas ?? faltaDeLosProductos(edicion) ?? faltaDeLosDatos(edicion, propuesta);
}

const algoSePerdio = (edicion: EdicionDeLote): boolean =>
  edicion.productos.some((p) => esPositiva(p.danada)) || edicion.filas.some((f) => esPositiva(f.perdida));

/** Quedan preguntas sin contestar, o contestadas «se perdió» sin decir qué. */
export function pendientesDeVarios(edicion: EdicionDeLote, por: DiferenciasPorExplicar): boolean {
  if (edicion.sePerdioTodo) return false;
  const deFilas = por.ingredientes.some(({ renglonId }) => {
    const fila = edicion.filas.find((f) => f.renglonId === renglonId);
    return !!fila && (fila.respuesta === null || (fila.respuesta === 'perdio' && !esPositiva(fila.perdida)));
  });
  const respuesta = edicion.respuestaDelRendimiento;
  return deFilas || (por.rendimiento && (respuesta === null || (respuesta === 'perdio' && !algoSePerdio(edicion))));
}

/** Lo que entró y lo que salió, en libras, o cuánta materia prima llevó una unidad del primer principal. */
export type Cuadre =
  | { forma: 'peso'; entro: number; salio: number; merma: number; porcentaje: number; exceso: boolean }
  | {
      forma: 'materia';
      porUnidad: number;
      materia: string;
      materiaNombre: string;
      unidad: string;
      producto: string;
    };

const librasDe = (cantidad: string, porUnidad: string | null | undefined): number =>
  (aDiezmilesimas(cantidad) / 10_000) * Number(porUnidad ?? 0);

const librasDeFila = (fila: FilaDeLote): number | null => {
  const opcion = fila.opciones.find((o) => o.articuloId === fila.articuloId);
  if (!opcion?.librasPorUnidad) return null;
  const usada = Math.max(0, aDiezmilesimas(fila.cantidad) - aDiezmilesimas(fila.perdida));
  return librasDe(deDiezmilesimas(usada), opcion.librasPorUnidad);
};

function porPeso(edicion: EdicionDeLote, salieron: ProductoEditado[]): Cuadre {
  const entro = edicion.filas.reduce((suma, fila) => suma + (librasDeFila(fila) ?? 0), 0);
  const sale = salieron.reduce((suma, p) => suma + librasDe(salidaDeProducto(p), p.librasPorUnidad), 0);
  // 0.01 libras de margen: es redondeo al convertir unidades, como en el servidor.
  const exceso = sale - entro > 0.01;
  return { forma: 'peso', entro, salio: sale, merma: entro - sale, porcentaje: (sale * 100) / entro, exceso };
}

function porMateria(edicion: EdicionDeLote, materia: FilaDeLote): Cuadre | null {
  const primero = edicion.productos.find((p) => p.clase === 'principal' && salio(p));
  if (!primero) return null;
  const opcion = materia.opciones.find((o) => o.articuloId === materia.articuloId);
  const usada = aDiezmilesimas(materia.cantidad) - aDiezmilesimas(materia.perdida);
  return {
    ...{ forma: 'materia', materia: opcion?.unidadNombre ?? '', materiaNombre: opcion?.articuloNombre ?? '' },
    ...{ unidad: primero.unidadNombre, producto: primero.nombre },
    porUnidad: usada / aDiezmilesimas(salidaDeProducto(primero)),
  };
}

export function cuadreDe(edicion: EdicionDeLote, propuesta: PropuestaDeLote): Cuadre | null {
  const materia = materiaDe(edicion, propuesta);
  const salieron = edicion.productos.filter(salio);
  if (edicion.sePerdioTodo || !materia || !esPositiva(materia.cantidad) || !salieron.length) return null;
  const sePesa = librasDeFila(materia) !== null && salieron.every((p) => p.librasPorUnidad);
  return sePesa ? porPeso(edicion, salieron) : porMateria(edicion, materia);
}

/** Cuánto hay en bodega de la materia prima elegida, en la unidad de la receta. */
export function enBodegaDe(edicion: EdicionDeLote, propuesta: PropuestaDeLote): string | null {
  const materia = materiaDe(edicion, propuesta);
  const hay = propuesta.enBodega?.find((e) => e.articuloId === materia?.articuloId)?.cantidad;
  return hay === undefined ? null : sinCeros(hay);
}

/** Si queda poco (hasta la décima parte), lo más probable es que ya no esté: se seca en el cuarto frío. */
export function quedaPoco(edicion: EdicionDeLote, propuesta: PropuestaDeLote): string | null {
  const materia = materiaDe(edicion, propuesta);
  const hay = enBodegaDe(edicion, propuesta);
  if (!materia || !hay || !esPositiva(materia.cantidad) || !esMayor(hay, materia.cantidad)) return null;
  const resto = aDiezmilesimas(hay) - aDiezmilesimas(materia.cantidad);
  return resto * 10 <= aDiezmilesimas(hay) ? deDiezmilesimas(resto) : null;
}
