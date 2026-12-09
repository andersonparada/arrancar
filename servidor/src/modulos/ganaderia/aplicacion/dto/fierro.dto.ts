/** Fierro tal como lo ve el usuario en pantalla. */
export interface FierroDto {
  id: string;
  nombre: string;
  numeroDeRegistro: string | null;
  fechaDeRegistro: string | null;
  registradoEn: string | null;
  titular: string | null;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un fierro, ya validado en su forma. */
export type SolicitudDeFierro = Omit<FierroDto, 'id'>;
