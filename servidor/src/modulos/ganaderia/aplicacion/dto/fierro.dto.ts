/** Fierro tal como lo ve el usuario en pantalla. */
export interface FierroDto {
  id: string;
  nombre: string;
  numeroDeRegistro: string | null;
  fechaDeRegistro: string | null;
  registradoEn: string | null;
  titular: string | null;
  /** La foto del fierro, si ya se subió; se abre por `GET /ganaderia/fierros/:id/imagen`. */
  imagenArchivoId: string | null;
  /** El documento del registro del fierro, si ya se subió; se abre por `.../documento`. */
  documentoArchivoId: string | null;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un fierro, ya validado en su forma. */
export type SolicitudDeFierro = Omit<FierroDto, 'id' | 'imagenArchivoId' | 'documentoArchivoId'>;
