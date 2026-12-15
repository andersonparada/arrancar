import { ProduccionEsperadaInvalida } from './errores-de-producciones-esperadas.js';

/** Lo que el ciclo espera cosechar de un coproducto, en la unidad base de su artículo; el decimal viaja como texto. */
export interface DatosDeProduccionEsperada {
  articuloId: string;
  cantidad: string;
}

const FORMA_DE_CANTIDAD = /^\d{1,10}(\.\d{1,4})?$/;
const MAXIMO_DE_PRODUCCIONES = 50;

function exigirCantidad({ cantidad }: DatosDeProduccionEsperada): void {
  if (!FORMA_DE_CANTIDAD.test(cantidad) || Number(cantidad) <= 0)
    throw new ProduccionEsperadaInvalida('La producción esperada debe ser mayor que cero, con hasta cuatro decimales.');
}

/**
 * Las producciones esperadas por coproducto de un ciclo: cada artículo una sola vez, solo de los coproductos del cultivo
 * (para el destino del ciclo) y con una cantidad mayor que cero.
 * @throws ProduccionEsperadaInvalida si algo no cumple las reglas.
 */
export function validarProduccionesEsperadas(
  producciones: readonly DatosDeProduccionEsperada[],
  coproductosDelCiclo: ReadonlySet<string>,
): DatosDeProduccionEsperada[] {
  if (producciones.length > MAXIMO_DE_PRODUCCIONES)
    throw new ProduccionEsperadaInvalida(`Un ciclo lleva hasta ${MAXIMO_DE_PRODUCCIONES} producciones esperadas.`);
  const vistos = new Set<string>();
  for (const produccion of producciones) {
    if (!coproductosDelCiclo.has(produccion.articuloId))
      throw new ProduccionEsperadaInvalida(
        'Solo se anota la producción esperada de los coproductos que no cuentan en la producción: la del principal y la de sus calidades va en el ciclo.',
      );
    if (vistos.has(produccion.articuloId))
      throw new ProduccionEsperadaInvalida('Un coproducto no puede repetirse en la producción esperada del ciclo.');
    vistos.add(produccion.articuloId);
    exigirCantidad(produccion);
  }
  return producciones.map(({ articuloId, cantidad }) => ({ articuloId, cantidad }));
}
