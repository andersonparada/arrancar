/** Concepto de caja tal como lo ve el usuario en pantalla. */
export interface ConceptoDeCajaDto {
  id: string;
  nombre: string;
  tipo: 'ingreso' | 'gasto';
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un concepto de caja, ya validado en su forma. */
export type SolicitudDeConceptoDeCaja = Omit<ConceptoDeCajaDto, 'id'>;
