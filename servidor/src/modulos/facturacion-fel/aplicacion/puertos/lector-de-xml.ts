import type { NodoXml } from '../../dominio/xml/nodo.js';

/** Lee un XML que viene de fuera: lo filtra, lo analiza en modo estricto y le quita las firmas y la adenda. */
export interface LectorDeXml {
  /** @throws XmlNoAceptado o XmlDeDteNoValido */
  leer(contenido: Buffer): NodoXml;
}
