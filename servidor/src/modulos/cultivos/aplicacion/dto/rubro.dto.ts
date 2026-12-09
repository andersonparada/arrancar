/** Rubro tal como lo ve el usuario en pantalla. */
export interface RubroDto {
  id: string;
  nombre: string;
  orden: number;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un rubro, ya validado en su forma. */
export type SolicitudDeRubro = Omit<RubroDto, 'id'>;
