/** Autorización del libro tal como lo ve el usuario en pantalla. */
export interface AutorizacionDelLibroDto {
  id: string;
  numeroDeAutorizacion: string;
  fechaDeAutorizacion: string;
  folioDesde: number;
  folioHasta: number;
}

/** Lo que se recibe para registrar o cambiar una autorización del libro, ya validado en su forma. */
export type SolicitudDeAutorizacionDelLibro = Omit<AutorizacionDelLibroDto, 'id'>;
