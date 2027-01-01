import { aCantidad, aEntero } from './decimales.js';
import { RecetaInvalida } from './errores.js';
import { MAXIMO_DE_PRODUCTOS } from './productos.js';
import type { DatosDeReceta, DatosDeVersion, Renglon } from './receta.js';

const fallar = (mensaje: string): never => {
  throw new RecetaInvalida(mensaje);
};

function revisarDeUnProducto({ productos, renglones, rendimientoNormal }: DatosDeVersion): void {
  if (productos.length > 0) fallar('Una receta de un solo producto no lleva lista de productos.');
  if (renglones.some((renglon) => renglon.esBase) || rendimientoNormal !== null) {
    fallar('La materia prima y lo que se aprovecha solo aplican a una receta de varios productos.');
  }
}

function revisarDeVarios({ productos, renglones, rendimientoNormal, diasDeVida }: DatosDeVersion): void {
  if (productos.length > MAXIMO_DE_PRODUCTOS) fallar(`Una receta admite hasta ${MAXIMO_DE_PRODUCTOS} productos.`);
  if (new Set(productos.map((p) => p.articuloId)).size !== productos.length) fallar('Un producto está repetido.');
  if (renglones.filter((renglon) => renglon.esBase).length > 1) fallar('Solo un ingrediente es la materia prima.');
  if (diasDeVida !== null) fallar('Los días de vida van en cada producto.');
  if (rendimientoNormal !== null && aCantidad(rendimientoNormal) === 0n) {
    fallar('Lo que normalmente se aprovecha debe ser mayor que cero, o déjelo vacío.');
  }
  const sinPrecioValido = productos.some(
    (p) => p.precioDeReferencia !== null && aCantidad(p.precioDeReferencia) === 0n,
  );
  if (sinPrecioValido) fallar('El precio de un producto debe ser mayor que cero.');
}

/** Lo que un borrador debe cumplir según rinda un producto o varios. */
export function revisarLoQueRinde(
  version: DatosDeVersion,
  { rinde, seHace, articuloId }: Pick<DatosDeReceta, 'seHace' | 'rinde' | 'articuloId'>,
): void {
  if (rinde === 'un_producto') {
    if (articuloId === null) fallar('Diga qué produce la receta.');
    return revisarDeUnProducto(version);
  }
  if (seHace !== 'por_lote') fallar('Lo que da varios productos se anota por lote.');
  if (articuloId !== null) fallar('Con varios productos, cada uno va en la lista de lo que sale.');
  revisarDeVarios(version);
}

/** La materia prima es la tanda misma: su cantidad es el rendimiento, en su unidad y sin merma. */
function esLaTanda({ veces, articulos }: Renglon, { rendimiento, unidadId }: DatosDeVersion): boolean {
  return (
    veces === 1 &&
    articulos.every(
      (a) =>
        a.unidadId === unidadId &&
        aCantidad(a.cantidad) === aCantidad(rendimiento) &&
        aEntero(a.mermaPorcentaje, 2) === 0n,
    )
  );
}

/** Lo que además se exige al publicar una receta de varios; el precio de cada producto lo revisa quien publica. */
export function revisarPublicacionDeVarios(version: DatosDeVersion): void {
  const base = version.renglones.find((renglon) => renglon.esBase);
  if (!base) fallar('Diga cuál es la materia prima de la receta.');
  else if (!esLaTanda(base, version)) {
    fallar(`${base.nombre}: la materia prima va con la misma cantidad y unidad de la tanda, y sin merma.`);
  }
  if (!version.productos.some((producto) => producto.clase === 'principal')) {
    fallar('Anote al menos un producto principal.');
  }
}
