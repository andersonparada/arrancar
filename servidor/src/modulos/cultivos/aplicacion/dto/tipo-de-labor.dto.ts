/** Tipo de labor tal como lo ve el usuario en pantalla. */
export interface TipoDeLaborDto {
  id: string;
  nombre: string;
  rubroId: string;
  aplicaInsumos: boolean;
  esCosecha: boolean;
  esTransformacion: boolean;
  activo: boolean;
  unidadSugerida: string | null;
  rubroNombre: string | null;
}

/** Lo que se recibe para registrar o cambiar un tipo de labor, ya validado en su forma. */
export type SolicitudDeTipoDeLabor = Omit<TipoDeLaborDto, 'id' | 'rubroNombre' | 'unidadSugerida'> & {
  /** Sin enviarla, se conserva la que tenía. */
  unidadSugerida?: string | null;
};
