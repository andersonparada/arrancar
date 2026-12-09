/** Variedad tal como la ve el usuario en pantalla. */
export interface VariedadDto {
  id: string;
  cultivoId: string;
  nombre: string;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar una variedad, ya validado en su forma. */
export type SolicitudDeVariedad = Pick<VariedadDto, 'nombre' | 'activo'>;
