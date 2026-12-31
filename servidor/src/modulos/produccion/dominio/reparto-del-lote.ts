import { repartirEnProporcion } from '../../core/compartido/dominio/reparto-proporcional.js';
import { LoteMalEscrito } from './errores-de-orden.js';
import type { ClaseDeProducto } from './productos.js';

/** Un producto de un lote al repartirle el costo: su peso es cantidad por precio, en centavos. */
export interface ProductoPorCostear {
  articuloId: string;
  nombre: string;
  clase: ClaseDeProducto;
  valorDeReparto: number;
}

const sumar = (montos: readonly number[]) => montos.reduce((suma, monto) => suma + monto, 0);

const delGrupo = (productos: readonly ProductoPorCostear[], clase: ClaseDeProducto) =>
  productos.map((p) => (p.clase === clase ? p.valorDeReparto : 0));

const repartir = (monto: number, pesos: number[], productos: readonly ProductoPorCostear[]) =>
  repartirEnProporcion(
    monto,
    pesos,
    productos.map((p) => p.articuloId),
  );

/**
 * Cuánto del costo conjunto (centavos) se lleva cada producto, en el orden dado. Lo de poco valor entra a su valor y
 * baja el costo de lo principal; si vale más que todo el lote, se reparten el costo y lo principal queda en cero.
 * La suma siempre es el costo.
 * @throws LoteMalEscrito si lo principal no pesa nada (no habría con qué repartir).
 */
export function repartirCostoDelLote(costo: number, productos: readonly ProductoPorCostear[]): number[] {
  const principales = delGrupo(productos, 'principal');
  if (sumar(principales) === 0) {
    throw new LoteMalEscrito(
      'Lo que se busca sacar no tiene valor con que repartir el costo: revise cantidad y precio.',
    );
  }
  const sobrantes = delGrupo(productos, 'subproducto');
  const valorDeSobrantes = sumar(sobrantes);
  const deSobrantes = valorDeSobrantes > costo ? repartir(costo, sobrantes, productos) : sobrantes;
  const dePrincipales = repartir(costo - sumar(deSobrantes), principales, productos);
  const costos = productos.map((_, i) => deSobrantes[i]! + dePrincipales[i]!);
  if (sumar(costos) !== costo) throw new Error('El reparto del costo del lote no suma el costo total.');
  return costos;
}

/** Desde este porcentaje del valor obtenido, lo de poco valor ya no es tan poco. */
const PARTE_QUE_AVISA = 10;

const nombrar = (productos: readonly ProductoPorCostear[]) => productos.map((p) => `«${p.nombre}»`).join(', ');

function avisoDeSobrantes(costo: number, productos: readonly ProductoPorCostear[]): string[] {
  const sobrantes = productos.filter((p) => p.clase === 'subproducto');
  const valor = sumar(sobrantes.map((p) => p.valorDeReparto));
  if (valor > costo) {
    return [
      `${nombrar(sobrantes)}: lo de poco valor vale más que lo que costó el lote. ` +
        'Revise el costo o páselo a productos buenos.',
    ];
  }
  if (valor * 100 <= sumar(productos.map((p) => p.valorDeReparto)) * PARTE_QUE_AVISA) return [];
  return [`${nombrar(sobrantes)} pasa del ${PARTE_QUE_AVISA} % de lo obtenido: conviene tratarlo como producto bueno.`];
}

/** Lo que se le dice a quien ve costos. */
export function avisosDelReparto(
  costo: number,
  productos: readonly ProductoPorCostear[],
  costos: readonly number[],
): string[] {
  const caros = productos.filter((p, i) => p.clase === 'principal' && costos[i]! > p.valorDeReparto);
  const deCaros = caros.length ? [`${nombrar(caros)}: cuesta más de lo que se vende.`] : [];
  return [...avisoDeSobrantes(costo, productos), ...deCaros];
}
