import type { FiguraCruda } from '../../dominio/dibujo/figura-leida.js';

/** Lee los terrenos de un KML. No toca la base de datos ni sale a internet. */
export interface LectorDeKml {
  /** @throws KmlNoValido, XmlNoAceptado o EsUnKmz. */
  leer(contenido: Buffer): FiguraCruda[];
}
