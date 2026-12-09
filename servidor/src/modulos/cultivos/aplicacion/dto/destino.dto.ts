/** Destino tal como lo ve el usuario en pantalla. */
export interface DestinoDto {
  id: string;
  nombre: string;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un destino, ya validado en su forma. */
export type SolicitudDeDestino = Omit<DestinoDto, 'id'>;
