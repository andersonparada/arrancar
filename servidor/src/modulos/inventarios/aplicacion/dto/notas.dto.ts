/** Un flete (u otro costo adicional) que la nota puede rebajar. Dinero como texto. */
export interface FleteDeLaNotaDto {
  lineaId: string;
  documento: string;
  numeroDeLinea: number;
  descripcion: string | null;
  repartido: string;
  rebajado: string;
  /** Lo que todavía se puede rebajar. */
  neto: string;
  /** La parte de la nota que corresponde a lo ya repartido. */
  propuesta: string;
}

/** Un renglón de saldo inicial al que se le puede aplicar la nota. */
export interface RenglonDeSaldoDeLaNotaDto {
  movimientoId: string;
  articuloNombre: string;
  articuloCodigo: string;
  unidadBaseNombre: string;
  loteCodigo: string | null;
  bodegaId: string;
  bodegaNombre: string;
  fecha: string;
  /** Lo que queda por devolver, en la unidad base. */
  quedan: string;
  /** Nulo sin el permiso de ver costos. */
  costo: string | null;
}
