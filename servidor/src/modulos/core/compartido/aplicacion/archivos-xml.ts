import type { Operador } from './operador.js';

export interface XmlPorGuardar {
  contenido: Buffer;
  /** Nombre que arma el servidor (no el que trajo nadie). */
  nombre: string;
  /** Recurso dueño, `<modulo>.<plural>`: solo se sirve desde la ruta de ese módulo. */
  recursoDueno: string;
}

export interface XmlGuardado {
  id: string;
  /** Huella de los bytes guardados, que son los recibidos: un XML firmado no se reescribe. */
  sha256: string;
  tamanoBytes: number;
}

/**
 * Los XML que un módulo archiva (por ejemplo una factura certificada). Se guardan tal como llegaron, tras el filtro
 * previo, y solo se bajan como adjunto desde el módulo dueño. Se usan dentro de su unidad de trabajo.
 */
export interface ArchivosXml {
  /** @throws XmlNoAceptado. Si la transacción se deshace, el archivo se borra. */
  guardar(operador: Operador, xml: XmlPorGuardar): Promise<XmlGuardado>;
  /** @throws RecursoNoEncontrado si no existe, es de otra empresa, de otro dueño o falta en el disco. */
  leer(archivoId: string, recursoDueno: string): Promise<Buffer>;
}
