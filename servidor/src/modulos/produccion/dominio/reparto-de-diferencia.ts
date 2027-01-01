import { asignarConTope, repartirEnProporcion } from '../../core/compartido/dominio/reparto-proporcional.js';
import type { ClaseDeProducto } from './productos.js';

/** Un producto de un lote al repartirle un cambio de costo. Montos en centavos. */
export interface ProductoConCosto {
  articuloId: string;
  clase: ClaseDeProducto;
  /** El peso guardado al repartir: cantidad por precio. */
  valorDeReparto: number;
  /** Lo que tiene hoy: el del lote más lo ya puesto al día. */
  costo: number;
}

const sumar = (a: readonly number[], b: readonly number[]) => a.map((valor, i) => valor + (b[i] ?? 0));

/** Reparte según el peso guardado, sin pasar del tope de cada uno; lo que no cabe queda en `sobrante`. */
function hasta(monto: number, productos: readonly ProductoConCosto[], topes: readonly number[]) {
  const pesos = productos.map((p, i) => (topes[i]! > 0 ? Math.max(p.valorDeReparto, 1) : 0));
  return asignarConTope(monto, { pesos, topes, llaves: productos.map((p) => p.articuloId) });
}

function segunElPeso(monto: number, productos: readonly ProductoConCosto[], clase: ClaseDeProducto): number[] {
  const pesos = productos.map((p) => (p.clase === clase ? p.valorDeReparto : 0));
  const sinPeso = pesos.every((peso) => peso === 0);
  const iguales = sinPeso ? productos.map((p) => (p.clase === clase ? 1 : 0)) : pesos;
  return repartirEnProporcion(
    monto,
    iguales,
    productos.map((p) => p.articuloId),
  );
}

/** Sube: primero se completan los subproductos hasta su valor; el resto va a los principales. */
function alSubir(monto: number, productos: readonly ProductoConCosto[]): number[] {
  const faltaAl = (p: ProductoConCosto) => (p.clase === 'subproducto' ? Math.max(p.valorDeReparto - p.costo, 0) : 0);
  const completar = hasta(monto, productos, productos.map(faltaAl));
  return sumar(completar.partes, segunElPeso(completar.sobrante, productos, 'principal'));
}

/** Baja: primero los principales hasta cero; después, los subproductos. */
function alBajar(monto: number, productos: readonly ProductoConCosto[]): number[] {
  const topeDe = (clase: ClaseDeProducto) => productos.map((p) => (p.clase === clase ? p.costo : 0));
  const principales = hasta(monto, productos, topeDe('principal'));
  const subproductos = hasta(principales.sobrante, productos, topeDe('subproducto'));
  // Lo que no quepa (nadie tiene costo que perder) va a los principales: la suma nunca cambia.
  const resto = segunElPeso(subproductos.sobrante, productos, 'principal');
  return sumar(sumar(principales.partes, subproductos.partes), resto).map((parte) => 0 - parte);
}

/**
 * Cuánto de un cambio de costo del lote (`centavos`, con signo) le toca a cada producto, en el orden dado. La suma
 * siempre es `centavos`, y se llega al mismo reparto que calcular de nuevo con los valores guardados (salvo centavos).
 */
export function repartirDiferencia(centavos: number, productos: readonly ProductoConCosto[]): number[] {
  if (productos.length === 1) return [centavos];
  return centavos >= 0 ? alSubir(centavos, productos) : alBajar(-centavos, productos);
}
