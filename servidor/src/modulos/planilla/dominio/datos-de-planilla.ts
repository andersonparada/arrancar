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

/** Los tipos que se saben crear; `aguinaldo` queda reservado en la base (`docs/modulos/diseno-planilla.md` §5.13). */
export const TIPOS_DE_PLANILLA_ACTIVOS = ['ordinaria', 'complementaria', 'finiquito', 'vacaciones', 'bono_14'] as const;

export type TipoDePlanilla = (typeof TIPOS_DE_PLANILLA)[number];
export type EstadoDePlanilla = (typeof ESTADOS_DE_PLANILLA)[number];
export type PapelDeInterviniente = (typeof PAPELES_DE_INTERVINIENTE)[number];

/** Las planillas especiales de una prestación anual: pagan un período cerrado y nada más (PL-20). */
export const esDePrestacionAnual = (tipo: TipoDePlanilla): tipo is 'aguinaldo' | 'bono_14' =>
  tipo === 'aguinaldo' || tipo === 'bono_14';

/**
 * ¿La planilla paga el tiempo trabajado? Solo la ordinaria y la complementaria: las demás no esperan días de cuadrilla
 * ni jornadas sin repartir (PL-20, M1).
 */
export const pagaDias = (tipo: TipoDePlanilla): boolean => tipo === 'ordinaria' || tipo === 'complementaria';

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
  /** Solo en las de Bono 14 y aguinaldo: primer día del período que pagan (1 de julio o 1 de diciembre). */
  periodoDePrestacion?: string | null;
}
