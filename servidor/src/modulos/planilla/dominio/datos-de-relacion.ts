import type { TipoDeContrato } from './datos-de-puesto.js';

export const CAUSAS_DE_FIN = [
  'renuncia',
  'despido_justificado',
  'despido_injustificado',
  'despido_indirecto',
  'mutuo_acuerdo',
  'fin_de_plazo_u_obra',
  'fallecimiento',
  'otra',
] as const;

export type CausaDeFin = (typeof CAUSAS_DE_FIN)[number];

/**
 * Causas que un lote puede llevar: solo las que el patrono decide por su cuenta. La renuncia y el mutuo acuerdo son actos
 * individuales y escritos, y las demás (despido justificado, fallecimiento…) también se piden por persona (CT arts. 30 y 83).
 */
export const CAUSAS_DE_LOTE = ['fin_de_plazo_u_obra', 'despido_injustificado'] as const satisfies readonly CausaDeFin[];

/** La renuncia y el mutuo acuerdo solo valen si constan por escrito y firmados por el trabajador (CT arts. 30 y 83). */
export const CAUSAS_QUE_EXIGEN_ESCRITO = ['renuncia', 'mutuo_acuerdo'] as const satisfies readonly CausaDeFin[];

/** ¿Esta causa exige confirmar que consta por escrito y firmada por el trabajador? */
export const exigeConstanciaEscrita = (causa: CausaDeFin): boolean =>
  (CAUSAS_QUE_EXIGEN_ESCRITO as readonly string[]).includes(causa);

/** El plazo fijo vence en una fecha pactada o al terminar un hecho (la cosecha, la obra) con fecha solo estimada. */
export const MODALIDADES_DEL_PLAZO = ['fecha', 'hecho'] as const;

export type ModalidadDelPlazo = (typeof MODALIDADES_DEL_PLAZO)[number];

/** Lo que se escribe de una relación laboral (`docs/modulos/diseno-planilla.md` §3.5 y §5.9). */
export interface DatosDeRelacion {
  fechaDeInicio: string;
  /** Desde cuándo corre la antigüedad (arts. 26, 82 y 83): la propone el sistema (§23.7.4); nunca es posterior al inicio. */
  antiguedadDesde: string;
  tipoDeContrato: TipoDeContrato;
  /** Obligatoria con plazo fijo; nula con indefinido y con obra determinada (CT art. 25). */
  modalidadDelPlazo: ModalidadDelPlazo | null;
  /** Obligatoria con la modalidad `hecho` («fin de la cosecha de tabaco 2026»); nula en las demás (10 a 300 letras). */
  descripcionDelHecho: string | null;
  /** Obligatoria con plazo fijo u obra determinada; nula con indefinido. Con `hecho` es la estimada. */
  fechaDeFinEstimada: string | null;
  contratoEscrito: boolean;
  /** Obligatoria con contrato escrito; nula sin él. De ella corren los 15 días para enviarlo a la DGT (CT art. 28). */
  fechaDeCelebracion: string | null;
  /** Solo con contrato escrito: cuándo se envió a la Dirección General de Trabajo. */
  fechaDeEnvioADgt: string | null;
  /** Solo sin contrato escrito: cuándo se entregó la constancia del art. 27. */
  constanciaVerbalEntregadaEn: string | null;
  observaciones: string | null;
}

/** Cómo terminó una relación. */
export interface TerminacionDeRelacion {
  fechaDeFin: string;
  causaDeFin: CausaDeFin;
  /** Solo en renuncia o mutuo acuerdo: la ratificación ante la Inspección General de Trabajo, si se hizo. */
  ratificacion?: RatificacionDeRenuncia | null;
}

/** La ratificación de una renuncia o de un acuerdo ante la Inspección General de Trabajo (opcional; la mejor prueba de que fue libre). */
export interface RatificacionDeRenuncia {
  fecha: string;
  acta: string;
}

export const LARGO_MAXIMO_DEL_ACTA = 60;
