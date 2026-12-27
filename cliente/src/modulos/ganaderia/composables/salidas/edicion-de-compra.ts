import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { Proposito, Sexo } from '../../servicios/animales.api';
import type { DatosDeCompra } from '../../servicios/compras.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { errorDePotrero } from '../potreros/potrero-obligatorio';
import { seLlamaPorNombre, type Especie } from '../especies';
import { vieneCastrado, type ClaseDeAnimal } from './clase-de-animal';
import {
  cuantosAnimales,
  erroresDeGuia,
  estaMalEscrito,
  frasePorSexo,
  numeroPositivoONulo,
} from './edicion-de-numeros';

/** Lo más que el servidor recibe en una compra. */
export const MAXIMO_DE_ANIMALES_DE_COMPRA = 1000;

/** Un animal de la compra: lo que lo distingue de los demás. Lo común (especie, raza, propósito) se escribe una vez. */
export interface FilaDeAnimalComprado {
  clave: number;
  arete: string;
  /** Solo se pide y se manda en caballos, burros y mulas. */
  nombre: string;
  sexo: Sexo;
  /** Vaca, novillo, potranca… `null` mientras no se elija; al elegirla queda el sexo. */
  categoria: string | null;
}

/** Lo que se escribe para registrar una compra de ganado. */
export interface EdicionDeCompra {
  fecha: string;
  localidadId: string | null;
  /** El potrero que recibe a todos los de la compra; `null` si no se eligió. */
  parcelaId: string | null;
  proveedorId: string | null;
  /** Solo si el vendedor no está en Terceros. */
  proveedor: string;
  pesoTotal: string;
  precioTotal: string;
  moneda: string;
  /** `null` mientras no se conteste (obligatorio con precio). */
  precioIncluyeIva: boolean | null;
  guiaDeMovilizacion: string;
  fechaDeLaGuia: string;
  observaciones: string;
  especie: Especie;
  razaId: string | null;
  proposito: Proposito;
  animales: FilaDeAnimalComprado[];
}

let siguienteClave = 0;

/** Las filas de animales que se agregan de un golpe, todas de la misma clase (si ya se eligió) y sin arete todavía. */
export function filasNuevas(cantidad: number, clase: ClaseDeAnimal | null): FilaDeAnimalComprado[] {
  return Array.from({ length: cantidad }, () => ({
    clave: ++siguienteClave,
    arete: '',
    nombre: '',
    sexo: clase?.sexo ?? 'hembra',
    categoria: clase?.categoria ?? null,
  }));
}

/** Una compra nueva: de hoy, de la especie dada y con una fila de animal para empezar. */
export const compraNueva = (especie: Especie, hoy: string = hoyEnIso()): EdicionDeCompra => ({
  fecha: hoy,
  localidadId: null,
  parcelaId: null,
  proveedorId: null,
  proveedor: '',
  pesoTotal: '',
  precioTotal: '',
  moneda: MONEDA_BASE,
  precioIncluyeIva: null,
  guiaDeMovilizacion: '',
  fechaDeLaGuia: '',
  observaciones: '',
  especie,
  razaId: null,
  proposito: 'engorde',
  animales: filasNuevas(1, null),
});

/** Agrega `cantidad` filas sin pasar del tope que recibe el servidor; devuelve cuántas quedaron fuera. */
export function conFilasAgregadas(
  edicion: EdicionDeCompra,
  cantidad: number,
  clase: ClaseDeAnimal | null,
): { edicion: EdicionDeCompra; sobran: number } {
  const caben = Math.max(0, MAXIMO_DE_ANIMALES_DE_COMPRA - edicion.animales.length);
  const agregar = Math.min(caben, Math.max(0, Math.floor(cantidad)));
  const animales = [...edicion.animales, ...filasNuevas(agregar, clase)];
  return { edicion: { ...edicion, animales }, sobran: Math.max(0, Math.floor(cantidad)) - agregar };
}

/** Al cambiar de especie, lo que era cada animal ya no vale: se elige de nuevo. */
export const sinClases = (filas: readonly FilaDeAnimalComprado[]): FilaDeAnimalComprado[] =>
  filas.map((fila) => ({ ...fila, categoria: null }));

/** Los aretes escritos que aparecen más de una vez en la compra. */
export function aretesRepetidos(filas: readonly FilaDeAnimalComprado[]): string[] {
  const vistos = new Set<string>();
  const repetidos = new Set<string>();
  for (const fila of filas) {
    const arete = fila.arete.trim();
    if (!arete) continue;
    if (vistos.has(arete)) repetidos.add(arete);
    vistos.add(arete);
  }
  return [...repetidos];
}

/** Lo primero que falta o sobra en los renglones de animales; `null` si están bien. */
function errorDeLasFilas({ animales, especie }: EdicionDeCompra): string | null {
  const [repetido] = aretesRepetidos(animales);
  const casos: [boolean, string][] = [
    [!animales.length, 'Agregue al menos un animal.'],
    [
      seLlamaPorNombre(especie) && animales.some((fila) => !fila.arete.trim() && !fila.nombre.trim()),
      'Escriba el arete o el nombre de cada animal.',
    ],
    [animales.some((fila) => fila.arete.trim().length > 20), 'Un arete lleva hasta 20 letras.'],
    [repetido !== undefined, `El arete ${repetido} está repetido en la compra.`],
    [animales.some((fila) => fila.categoria === null), 'Elija qué es cada animal.'],
  ];
  return casos.find(([falla]) => falla)?.[1] ?? null;
}

/** Los errores del vendedor y de los animales. */
function erroresDeAnimales(edicion: EdicionDeCompra): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.proveedorId && !edicion.proveedor.trim()) errores.proveedorId = 'Elija al vendedor o escriba su nombre.';
  const animales = errorDeLasFilas(edicion);
  if (animales) errores.animales = animales;
  return errores;
}

/** Los errores de cuándo y a dónde llegan los animales. */
function erroresDeLlegada(edicion: EdicionDeCompra, potreroObligatorio: boolean): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha en que llegaron los animales.';
  if (!edicion.localidadId) errores.localidadId = 'Elija la finca que recibe los animales.';
  const potrero = errorDePotrero(potreroObligatorio, edicion.parcelaId);
  if (potrero) errores.parcelaId = potrero;
  return errores;
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeCompra(
  edicion: EdicionDeCompra,
  enKilos: (texto: string) => number | null,
  potreroObligatorio = false,
): Record<string, string> {
  const errores = {
    ...erroresDeAnimales(edicion),
    ...erroresDeGuia(edicion.guiaDeMovilizacion, edicion.fechaDeLaGuia),
    ...erroresDeLlegada(edicion, potreroObligatorio),
  };
  if (edicion.pesoTotal.trim() && enKilos(edicion.pesoTotal) === null)
    errores.pesoTotal = 'Escriba el peso como un número mayor que cero, con hasta 2 decimales, o déjelo vacío.';
  if (estaMalEscrito(edicion.precioTotal, 2))
    errores.precioTotal = 'Escriba el precio como un número mayor que cero, con hasta 2 decimales, o déjelo vacío.';
  if (edicion.precioTotal.trim() && edicion.precioIncluyeIva === null)
    errores.precioIncluyeIva = 'Diga si el precio pactado incluye el IVA.';
  return errores;
}

/** El peso en kilos y el precio con su moneda y su IVA; sin precio no se manda moneda ni IVA. */
function datosDeDinero(edicion: EdicionDeCompra, enKilos: (texto: string) => number | null) {
  const peso = edicion.pesoTotal.trim() ? enKilos(edicion.pesoTotal) : null;
  const precio = numeroPositivoONulo(edicion.precioTotal, 2);
  return {
    pesoTotalKg: peso === null ? null : peso.toFixed(2),
    precioTotal: precio,
    moneda: precio ? edicion.moneda : null,
    precioIncluyeIva: precio ? edicion.precioIncluyeIva : null,
  };
}

/** Lo que se manda de cada animal: lo suyo más lo que comparte toda la compra. */
const animalesDeCompra = (edicion: EdicionDeCompra) =>
  edicion.animales.map((fila) => ({
    arete: textoONulo(fila.arete),
    nombre: seLlamaPorNombre(edicion.especie) ? textoONulo(fila.nombre) : null,
    especie: edicion.especie,
    sexo: fila.sexo,
    proposito: edicion.proposito,
    razaId: edicion.razaId,
    categoria: fila.categoria,
    castrado: vieneCastrado(fila.categoria),
    parcelaId: edicion.parcelaId,
  }));

/** Lo que se manda al servidor; `null` si aún falta algo. */
export function datosDeCompra(
  edicion: EdicionDeCompra,
  enKilos: (texto: string) => number | null,
  potreroObligatorio = false,
): DatosDeCompra | null {
  if (Object.keys(erroresDeCompra(edicion, enKilos, potreroObligatorio)).length || !edicion.localidadId) return null;
  const conGuia = edicion.guiaDeMovilizacion.trim() !== '';
  return {
    ...datosDeDinero(edicion, enKilos),
    fecha: edicion.fecha,
    localidadId: edicion.localidadId,
    proveedorId: edicion.proveedorId,
    proveedor: edicion.proveedorId ? null : textoONulo(edicion.proveedor),
    guiaDeMovilizacion: textoONulo(edicion.guiaDeMovilizacion),
    fechaDeLaGuia: conGuia ? textoONulo(edicion.fechaDeLaGuia) : null,
    observaciones: textoONulo(edicion.observaciones),
    animales: animalesDeCompra(edicion),
  };
}

/** Los nombres que el resumen necesita y la edición no guarda: la finca y el vendedor elegidos de las listas. */
export interface NombresDeLaCompra {
  finca: string | null;
  vendedor: string | null;
  potrero?: string | null;
}

/** La frase que explica qué va a pasar al guardar, para verla antes de tocar el botón. */
export function resumenDeCompra(edicion: EdicionDeCompra, nombres: NombresDeLaCompra): string {
  const hembras = edicion.animales.filter((fila) => fila.sexo === 'hembra').length;
  const machos = edicion.animales.length - hembras;
  const vendedor = nombres.vendedor ?? (edicion.proveedor.trim() || 'el vendedor');
  const potrero = nombres.potrero ? `, potrero ${nombres.potrero}` : '';
  const finca = nombres.finca ? ` a la finca ${nombres.finca}${potrero}` : '';
  const cuantos = frasePorSexo(hembras, machos);
  const [verbo, comprados] = edicion.animales.length === 1 ? ['Se dará', 'comprado'] : ['Se darán', 'comprados'];
  return `${verbo} de alta ${cuantosAnimales(edicion.animales.length)} (${cuantos}) ${comprados} a ${vendedor}${finca}.`;
}
