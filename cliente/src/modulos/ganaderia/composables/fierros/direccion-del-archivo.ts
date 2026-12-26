import { apiFierros, type ArchivoDeFierro, type Fierro } from '../../servicios/fierros.api';

export const idDelArchivoDeFierro = (fierro: Fierro, cual: ArchivoDeFierro): string | null =>
  cual === 'imagen' ? fierro.imagenArchivoId : fierro.documentoArchivoId;

/** Dónde se abre la imagen o el documento del fierro. */
export const direccionDelArchivoDeFierro = (fierro: Fierro, cual: ArchivoDeFierro): string =>
  apiFierros.direccionDelArchivo(fierro.id, cual, idDelArchivoDeFierro(fierro, cual));
