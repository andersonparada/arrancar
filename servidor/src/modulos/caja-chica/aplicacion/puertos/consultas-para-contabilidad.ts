/** Lo que Contabilidad lleva en la cuenta de Caja chica de un fondo a una fecha: su monto menos lo asignado sin reponer. */
export interface SaldoContableDeUnFondo {
  fondoId: string;
  nombre: string;
  saldoCentavos: number;
}

/** Los documentos del libro que Caja chica tiene sin asignar a un fondo a una fecha. */
export interface DocumentosSinAsignarAlCorte {
  /** Con signo contable: las facturas son acreedoras (negativo) y las notas de crédito, deudoras. */
  saldoCentavos: number;
  cantidad: number;
  /** Los que llevan más de 30 días sin asignar: cuántos y desde cuándo el más antiguo. */
  atrasados: { cantidad: number; desde: string | null };
}

export interface ConsultasParaContabilidad {
  /** Los fondos abiertos al corte con lo que Contabilidad debe tener en su cuenta de Caja chica. */
  saldosDeLosFondos(corte: string): Promise<SaldoContableDeUnFondo[]>;
  documentosSinAsignar(corte: string): Promise<DocumentosSinAsignarAlCorte>;
  /**
   * Los ya asignados a un fondo con fecha hasta el corte y vigentes al corte, con el signo contrario (las facturas son
   * deudoras) y sin atrasados: es lo que la apertura lleva con un corte anterior al inicio de la empresa.
   */
  documentosYaAsignados(corte: string): Promise<DocumentosSinAsignarAlCorte>;
  /** Los fondos de la empresa (los que el usuario ve), para ofrecerlos como llave del enlace `caja_chica`. */
  fondosParaEnlazar(): Promise<{ id: string; nombre: string; activo: boolean }[]>;
}
