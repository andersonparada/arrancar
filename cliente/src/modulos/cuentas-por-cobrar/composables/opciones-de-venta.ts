/**
 * Lo que se pregunta al vender algo que se hace al momento (sabores, «sin…»), sin Vue. Los nombres y las veces los da el
 * servidor; aquí no hay cantidades ni costos, y el servidor vuelve a revisar lo elegido.
 */
import type { ProductoDelMostrador, OpcionesDeProducto, RenglonConOpciones } from '../servicios/mostrador.api';
import type { OpcionPedida } from '../servicios/ventas.api';

/** Lo elegido de un ingrediente. */
export interface Eleccion {
  /** El componente de un combo; nulo si es el producto mismo. */
  productoId: string | null;
  renglonId: string;
  /** El nombre del ingrediente en la receta. */
  nombre: string;
  elegidos: { articuloId: string; nombre: string; veces: number }[];
  /** En cuántas porciones no lo lleva. */
  sin: number;
}

/** Lo elegido en un toque: una unidad (o, en la factura, el renglón completo). */
export type Preparado = Eleccion[];

/** Una pregunta de la hoja: un ingrediente con opciones. */
export interface PasoDeOpciones {
  clave: string;
  productoId: string | null;
  /** El producto del combo al que pertenece; vacío si no es un combo. */
  componente: string;
  renglon: RenglonConOpciones;
  /** Cuántas unidades del producto se preguntan. */
  unidades: number;
  /** Cuántas porciones hay que elegir. */
  requerido: number;
}

export interface Respuesta {
  veces: Record<string, number>;
  sin: boolean;
}

export type Respuestas = Record<string, Respuesta>;

export interface CatalogoConOpciones {
  productos: readonly ProductoDelMostrador[];
  opciones?: readonly OpcionesDeProducto[] | undefined;
}

const redondear = (numero: number): number => Math.round(numero * 10_000) / 10_000;

function pasosDelProducto(
  catalogo: CatalogoConOpciones,
  productoId: string,
  { unidades, deCombo }: { unidades: number; deCombo: boolean },
): PasoDeOpciones[] {
  const suyas = catalogo.opciones?.find((o) => o.productoId === productoId);
  const componente = deCombo ? (catalogo.productos.find((p) => p.id === productoId)?.nombre ?? '') : '';
  return (suyas?.renglones ?? []).map((renglon) => ({
    clave: `${productoId}:${renglon.renglonId}`,
    ...{ productoId: deCombo ? productoId : null, componente, renglon, unidades },
    requerido: redondear(renglon.veces * unidades),
  }));
}

/** Las preguntas de `cantidad` unidades de un producto; en un combo, las de cada producto que lleva. */
export function pasosDe(catalogo: CatalogoConOpciones, productoId: string, cantidad = 1): PasoDeOpciones[] {
  const producto = catalogo.productos.find((p) => p.id === productoId);
  if (producto?.tipo !== 'combo') {
    return pasosDelProducto(catalogo, productoId, { unidades: cantidad, deCombo: false });
  }
  return producto.componentes.flatMap((parte) => {
    const unidades = redondear(Number(parte.cantidad) * cantidad);
    return pasosDelProducto(catalogo, parte.productoId, { unidades, deCombo: true });
  });
}

export const respuestaVacia = (): Respuesta => ({ veces: {}, sin: false });

export const elegidas = ({ veces }: Respuesta): number =>
  redondear(Object.values(veces).reduce((suma, n) => suma + n, 0));

/** Tocar un sabor suma uno; si solo hay que elegir uno, cambia al tocado. */
export function tocar(respuesta: Respuesta, paso: PasoDeOpciones, articuloId: string): Respuesta {
  if (paso.requerido === 1) return { sin: false, veces: { [articuloId]: 1 } };
  const falta = redondear(paso.requerido - elegidas(respuesta));
  if (falta <= 0) return respuesta;
  const veces = redondear((respuesta.veces[articuloId] ?? 0) + Math.min(1, falta));
  return { sin: false, veces: { ...respuesta.veces, [articuloId]: veces } };
}

export function quitarUno(respuesta: Respuesta, articuloId: string): Respuesta {
  const { [articuloId]: actual = 0, ...resto } = respuesta.veces;
  const queda = redondear(actual - 1);
  return { ...respuesta, veces: queda > 0 ? { ...resto, [articuloId]: queda } : resto };
}

export const alternarSin = ({ sin }: Respuesta): Respuesta => ({ veces: {}, sin: !sin });

/** Lo primero que falta por elegir, o `null` si ya está todo. */
export function faltaPorElegir(pasos: readonly PasoDeOpciones[], respuestas: Respuestas): string | null {
  for (const paso of pasos) {
    const respuesta = respuestas[paso.clave] ?? respuestaVacia();
    if (!paso.renglon.seElige || respuesta.sin) continue;
    const falta = redondear(paso.requerido - elegidas(respuesta));
    if (falta > 0) return `Falta elegir ${falta} de ${paso.renglon.nombre}.`;
  }
  return null;
}

function eleccionDe(paso: PasoDeOpciones, respuesta: Respuesta): Eleccion {
  const { renglonId, nombre, articulos, seElige } = paso.renglon;
  const elegidos = articulos
    .filter((a) => seElige && !respuesta.sin && respuesta.veces[a.articuloId])
    .map((a) => ({ ...a, veces: respuesta.veces[a.articuloId]! }));
  return { productoId: paso.productoId, renglonId, nombre, elegidos, sin: respuesta.sin ? paso.unidades : 0 };
}

export const preparadoDe = (pasos: readonly PasoDeOpciones[], respuestas: Respuestas): Preparado =>
  pasos.map((paso) => eleccionDe(paso, respuestas[paso.clave] ?? respuestaVacia()));

/** La hoja se abre con lo de la vez anterior, para repetirlo con un toque. */
export function respuestasDe(pasos: readonly PasoDeOpciones[], anterior?: Preparado): Respuestas {
  return Object.fromEntries(
    pasos.map((paso) => {
      const antes = anterior?.find((e) => e.renglonId === paso.renglon.renglonId && e.productoId === paso.productoId);
      const vigentes = (antes?.elegidos ?? []).filter((e) =>
        paso.renglon.articulos.some((a) => a.articuloId === e.articuloId),
      );
      const veces = Object.fromEntries(vigentes.map((e) => [e.articuloId, e.veces]));
      const sirve = elegidas({ veces, sin: false }) <= paso.requerido;
      return [paso.clave, { veces: sirve ? veces : {}, sin: (antes?.sin ?? 0) > 0 && paso.renglon.sePuedeQuitar }];
    }),
  );
}

function sumar(total: Eleccion, otra: Eleccion): Eleccion {
  const elegidos = [...total.elegidos];
  for (const nuevo of otra.elegidos) {
    const i = elegidos.findIndex((e) => e.articuloId === nuevo.articuloId);
    if (i < 0) elegidos.push(nuevo);
    else elegidos[i] = { ...nuevo, veces: redondear(elegidos[i]!.veces + nuevo.veces) };
  }
  return { ...total, elegidos, sin: redondear(total.sin + otra.sin) };
}

/** Lo que se manda: lo de todas las unidades, sumado por ingrediente. */
export function opcionesPedidas(preparados: readonly Preparado[]): OpcionPedida[] {
  const porRenglon = new Map<string, Eleccion>();
  for (const eleccion of preparados.flat()) {
    const clave = `${eleccion.productoId ?? ''}:${eleccion.renglonId}`;
    const antes = porRenglon.get(clave);
    porRenglon.set(clave, antes ? sumar(antes, eleccion) : eleccion);
  }
  return [...porRenglon.values()].map(({ productoId, renglonId, elegidos, sin }) => ({
    ...(productoId ? { productoId } : {}),
    renglonId,
    articulos: elegidos.map(({ articuloId, veces }) => ({ articuloId, veces: String(veces) })),
    sin: String(sin),
  }));
}

const enMinuscula = (texto: string) => texto.charAt(0).toLocaleLowerCase('es') + texto.slice(1);

/** «Helado de fresa ×2, Helado de vainilla · sin cereza». */
export function textoDelPreparado(preparado: Preparado): string {
  const lleva = preparado.flatMap(({ elegidos }) =>
    elegidos.map(({ nombre, veces }) => (veces === 1 ? nombre : `${nombre} ×${veces}`)),
  );
  const sin = preparado.filter((e) => e.sin > 0).map((e) => `sin ${enMinuscula(e.nombre)}`);
  return [lleva.join(', '), sin.join(', ')].filter(Boolean).join(' · ') || 'Como siempre';
}

/** Las unidades iguales se dicen juntas: «2 × Fresa ×3». */
export function resumenDePreparados(preparados: readonly Preparado[]): string[] {
  const veces = new Map<string, number>();
  for (const texto of preparados.map(textoDelPreparado)) veces.set(texto, (veces.get(texto) ?? 0) + 1);
  return [...veces].map(([texto, n]) => (n === 1 ? texto : `${n} × ${texto}`));
}

/** Si lo ya elegido no alcanza para la cantidad escrita (factura), qué falta. */
export function faltaEnElRenglon(pasos: readonly PasoDeOpciones[], preparados: readonly Preparado[]): boolean {
  const pedidas = opcionesPedidas(preparados);
  return pasos.some((paso) => {
    const suya = pedidas.find(
      (p) => p.renglonId === paso.renglon.renglonId && (p.productoId ?? null) === paso.productoId,
    );
    const sin = Number(suya?.sin ?? 0);
    const puestas = (suya?.articulos ?? []).reduce((suma, a) => suma + Number(a.veces), 0);
    // «Sin …» vale para todas las unidades del renglón: si la cantidad cambió, se vuelve a preguntar.
    if (sin > 0 && sin !== paso.unidades) return true;
    return paso.renglon.seElige && redondear(puestas + sin * paso.renglon.veces) !== paso.requerido;
  });
}
