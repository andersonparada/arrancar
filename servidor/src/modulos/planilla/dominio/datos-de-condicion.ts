import type { ClaseDeTrabajo, DestinoDelCosto, Jornada, TipoDePago, UnidadDelSalario } from './datos-de-puesto.js';
import type { ActividadDeSalarioMinimo } from './salario-minimo.js';

/** Un concepto que se paga o descuenta en cada período con su valor; nulo, se usa el del concepto. */
export interface ConceptoDeCondicion {
  conceptoId: string;
  valor: string | null;
  cantidad: string | null;
  /** Obligatorio con la especie de alimentos del campo (C1). */
  consentimientoEn: string | null;
  /** La línea vino del puesto (la usa «Aplicar a condiciones vigentes»). */
  delPuesto: boolean;
}

/** Lo que se escribe de una condición (`docs/modulos/diseno-planilla.md` §3.6 y §5.10). */
export interface DatosDeCondicion {
  vigenteDesde: string;
  grupoDePagoId: string;
  localidadId: string;
  departamentoId: string | null;
  puestoId: string;
  /** Foto del nombre del puesto al crear la condición (libro de salarios). */
  nombreDelPuesto: string;
  /** Verdadero si algún valor o concepto difiere del puesto; lo pone el caso de uso. */
  ajustada: boolean;
  actividad: ActividadDeSalarioMinimo;
  jornada: Jornada;
  horasSemanales: string | null;
  tipoDePago: TipoDePago;
  claseDeTrabajo: ClaseDeTrabajo;
  /** Nulo en el destajo. */
  salarioBase: string | null;
  unidadDelSalario: UnidadDelSalario | null;
  destinoDelCosto: DestinoDelCosto;
  conceptos: ConceptoDeCondicion[];
}

/** Tope de conceptos por condición y de condiciones por aplicación de un puesto (§21.2). */
export const TOPE_DE_CONCEPTOS_POR_CONDICION = 40;
export const TOPE_DE_CONDICIONES_POR_APLICACION = 500;
