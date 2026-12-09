import type { TipoDeContrato } from './datos-de-puesto.js';

export const CAUSAS_DE_FIN = [
  'renuncia',
  'despido_justificado',
  'despido_injustificado',
  'mutuo_acuerdo',
  'fin_de_plazo_u_obra',
  'fallecimiento',
  'otra',
] as const;

export type CausaDeFin = (typeof CAUSAS_DE_FIN)[number];

/** Lo que se escribe de una relación laboral (`docs/modulos/diseno-planilla.md` §3.5 y §5.9). */
export interface DatosDeRelacion {
  fechaDeInicio: string;
  tipoDeContrato: TipoDeContrato;
  /** Obligatoria con plazo fijo u obra determinada; nula con indefinido. */
  fechaDeFinEstimada: string | null;
  contratoEscrito: boolean;
  fechaDeRegistroMintrab: string | null;
  observaciones: string | null;
}

/** Cómo terminó una relación. */
export interface TerminacionDeRelacion {
  fechaDeFin: string;
  causaDeFin: CausaDeFin;
}
