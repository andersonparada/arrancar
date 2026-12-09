/** Variedad tal como la ve el usuario en pantalla. */
export interface VariedadDto {
  id: string;
  cultivoId: string;
  nombre: string;
  activo: boolean;
}

/** Variedad con el nombre de su cultivo, para el Excel que lista las de todos los cultivos. */
export interface VariedadConCultivoDto extends VariedadDto {
  cultivoNombre: string;
}

/** Lo que se recibe para registrar o cambiar una variedad, ya validado en su forma. */
export type SolicitudDeVariedad = Pick<VariedadDto, 'nombre' | 'activo'>;
