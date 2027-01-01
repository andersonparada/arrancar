import { aCantidad } from './decimales.js';
import { RecetaInvalida, VigenciaInvalida } from './errores.js';
import {
  ultimaPublicada,
  type DatosDeReceta,
  type DatosDeVersion,
  type Renglon,
  type SeHace,
  type Version,
} from './receta.js';
import { revisarLoQueRinde, revisarPublicacionDeVarios } from './revision-de-varios.js';

function revisarRenglon(renglon: Renglon, seHace: SeHace): void {
  const { nombre, articulos, seEligeAlVender, sePuedeQuitar } = renglon;
  const fallar = (mensaje: string) => {
    throw new RecetaInvalida(`${nombre}: ${mensaje}`);
  };
  if (seHace === 'por_lote' && (seEligeAlVender || sePuedeQuitar)) {
    fallar('elegir o quitar al vender solo aplica a lo que se hace al vender.');
  }
  if (articulos.length === 0) fallar('falta el ingrediente.');
  if (new Set(articulos.map((a) => a.articuloId)).size !== articulos.length) fallar('un artículo está repetido.');
  if (articulos.filter((a) => a.principal).length > 1) fallar('solo un ingrediente puede ser el principal.');
  if (articulos.some((a) => aCantidad(a.cantidad) <= 0n)) fallar('la cantidad debe ser mayor que cero.');
}

type Forma = Pick<DatosDeReceta, 'seHace' | 'rinde' | 'articuloId'>;

/** Reglas de todo borrador: cantidades, sustitutos sin repetir y lo propio de cómo se hace y de lo que rinde. */
export function revisarBorrador(datos: DatosDeVersion, forma: Forma): void {
  if (aCantidad(datos.rendimiento) <= 0n) throw new RecetaInvalida('Diga para cuántos alcanza la receta.');
  datos.renglones.forEach((renglon) => revisarRenglon(renglon, forma.seHace));
  revisarLoQueRinde(datos, forma);
}

/**
 * Lo que además se exige al publicar: al menos un ingrediente, un principal en cada renglón y una fecha posterior a la
 * de la última versión publicada.
 */
export function revisarPublicacion(entrada: {
  borrador: DatosDeVersion;
  forma: Forma;
  versiones: readonly Version[];
  vigenteDesde: string;
}): void {
  const { borrador, forma, versiones, vigenteDesde } = entrada;
  revisarBorrador(borrador, forma);
  if (borrador.renglones.length === 0) throw new RecetaInvalida('La receta no tiene ingredientes.');
  const sinPrincipal = borrador.renglones.find((renglon) => !renglon.articulos.some((a) => a.principal));
  if (sinPrincipal) throw new RecetaInvalida(`${sinPrincipal.nombre}: falta elegir el ingrediente principal.`);
  if (forma.rinde === 'varios') revisarPublicacionDeVarios(borrador);
  const anterior = ultimaPublicada(versiones)?.vigenteDesde;
  if (anterior && vigenteDesde <= anterior) throw new VigenciaInvalida(anterior);
}
