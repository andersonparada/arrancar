export const TIPOS_DE_PLANILLA = [
  'ordinaria',
  'complementaria',
  'aguinaldo',
  'bono_14',
  'finiquito',
  'vacaciones',
] as const;
export const ESTADOS_DE_PLANILLA = ['borrador', 'calculada', 'aprobada', 'pagada', 'anulada'] as const;
export const PAPELES_DE_INTERVINIENTE = [
  'novedad',
  'ajuste',
  'calculo',
  'trabajadores',
  'alta_de_trabajador',
  'cambio_de_cuenta',
  'cambio_de_salario',
  'novedad_de_monto',
  'reparto_de_cuadrilla',
  'dia_de_cuadrilla',
  'precio_de_labor',
] as const;

/** Los tipos que la fase 1 sabe crear; los demás quedan reservados en la base (`docs/modulos/diseno-planilla.md` §5.13). */
export const TIPOS_DE_PLANILLA_ACTIVOS = ['ordinaria', 'complementaria', 'finiquito', 'vacaciones'] as const;

export type TipoDePlanilla = (typeof TIPOS_DE_PLANILLA)[number];
export type EstadoDePlanilla = (typeof ESTADOS_DE_PLANILLA)[number];
export type PapelDeInterviniente = (typeof PAPELES_DE_INTERVINIENTE)[number];

/** Lo que se escribe para crear una planilla: el grupo, el tipo, el período y las fechas. */
export interface DatosDePlanilla {
  grupoDePagoId: string;
  tipo: TipoDePlanilla;
  /** Obligatoria con `complementaria`: la planilla del mismo período que completa. */
  complementaA: string | null;
  desde: string;
  hasta: string;
  fechaDePago: string;
  fechaDeDevengo: string;
  /** Primer día del mes al que se declara en el IGSS. */
  mesDeSeguridadSocial: string;
  localidadId: string | null;
}
