/** Los documentos del libro que Cuentas por liquidar tiene sin asignar a un anticipo a una fecha. */
export interface DocumentosSinAsignarAlCorte {
  /** Con signo contable: las facturas son acreedoras (negativo) y las notas de crédito, deudoras. */
  saldoCentavos: number;
  cantidad: number;
  /** Los que llevan más de 30 días sin asignar: cuántos y desde cuándo el más antiguo. */
  atrasados: { cantidad: number; desde: string | null };
}

/** Lo que los anticipos en curso al corte tienen por justificar (entregado menos gastado), sin tocar los liquidados. */
export interface AnticiposPorLiquidarAlCorte {
  /** Lo entregado menos lo gastado de los anticipos aún no liquidados ni anulados al corte. */
  porJustificarCentavos: number;
  cantidad: number;
}

export interface ConsultasParaContabilidad {
  anticiposPorLiquidar(corte: string): Promise<AnticiposPorLiquidarAlCorte>;
  documentosSinAsignar(corte: string): Promise<DocumentosSinAsignarAlCorte>;
  /**
   * Los ya asignados a un anticipo con fecha hasta el corte y vigentes al corte, con el signo contrario (las facturas son
   * deudoras) y sin atrasados: es lo que la apertura lleva con un corte anterior al inicio de la empresa.
   */
  documentosYaAsignados(corte: string): Promise<DocumentosSinAsignarAlCorte>;
}
