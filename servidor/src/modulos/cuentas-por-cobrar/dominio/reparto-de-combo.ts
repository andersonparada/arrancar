import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El total de un combo no alcanza para dar un centavo a cada componente. */
export class ComboSinReparto extends ReglaDeNegocioInfringida {
  readonly codigo = 'combo_sin_reparto';
}

/** Un componente del combo: su precio individual en centavos y su cantidad en diezmilésimas (1.5 = 15000). */
export interface ComponenteParaRepartir {
  precioEnCentavos: number;
  cantidadEnDiezmilesimas: number;
}

/** `"1.5"` → `15000`; nunca pasa por punto flotante. Sirve para comparar y repartir cantidades de hasta 4 decimales. */
export function enDiezmilesimas(cantidad: string): number {
  const [enteros = '0', decimales = ''] = cantidad.trim().split('.');
  return Number(enteros) * 10_000 + Number(decimales.padEnd(4, '0').slice(0, 4));
}

const pesoDe = ({ precioEnCentavos, cantidadEnDiezmilesimas }: ComponenteParaRepartir) =>
  BigInt(precioEnCentavos) * BigInt(cantidadEnDiezmilesimas);

/** El índice del componente de mayor valor; si hay empate, el primero. */
function indiceDelMayor(pesos: readonly bigint[]): number {
  return pesos.reduce((mayor, peso, indice) => (peso > pesos[mayor]! ? indice : mayor), 0);
}

/**
 * Reparte el total de un combo entre sus componentes, en centavos enteros (CV-15): cada uno recibe un centavo y el
 * resto se divide en proporción a su valor (precio por cantidad); el residuo que queda va al de mayor valor. La suma
 * siempre es exactamente el total.
 * @throws ComboSinReparto si el total no alcanza para un centavo por componente.
 */
export function repartirCombo(totalEnCentavos: number, componentes: readonly ComponenteParaRepartir[]): number[] {
  if (componentes.length === 0 || totalEnCentavos < componentes.length)
    throw new ComboSinReparto('El total del combo no alcanza para un centavo por componente.');
  const pesos = componentes.map(pesoDe);
  const sumaDePesos = pesos.reduce((suma, peso) => suma + peso, 0n);
  const porRepartir = BigInt(totalEnCentavos - componentes.length);
  const partes = pesos.map((peso) => 1 + (sumaDePesos === 0n ? 0 : Number((porRepartir * peso) / sumaDePesos)));
  const residuo = totalEnCentavos - partes.reduce((suma, parte) => suma + parte, 0);
  partes[indiceDelMayor(pesos)]! += residuo;
  return partes;
}
