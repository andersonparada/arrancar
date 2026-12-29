export interface CuentaDeOrigenDto {
  id: string;
  codigo: string;
  nombre: string;
}

export interface ConceptoDeOrigenDto {
  id: string;
  nombre: string;
}

/** Las cuentas y los conceptos de un rubro, o los que se pueden elegir. Sin el módulo dueño, su lista va vacía. */
export interface OrigenesDto {
  cuentas: CuentaDeOrigenDto[];
  conceptos: ConceptoDeOrigenDto[];
}

/** Lo que se quiere dejar ligado. Una lista que no llega se conserva como está. */
export interface SolicitudDeOrigenes {
  cuentaIds?: string[];
  conceptoIds?: string[];
  motivo?: string | null;
}
