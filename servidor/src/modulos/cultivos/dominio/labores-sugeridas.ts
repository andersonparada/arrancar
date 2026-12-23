/**
 * Las labores que se ofrecen con un botón por cultivo (CC-3), según el dictamen del agrónomo
 * (`docs/modulos/estudios-dia-de-la-cuadrilla/13-labores-por-cultivo-del-agronomo.md`). No entran a la semilla
 * general: la empresa escoge cuáles agrega y después son suyas. Banano y plátano llegan con CC-6.
 */
export interface LaborSugerida {
  nombre: string;
  rubro: string;
  aplicaInsumos?: boolean;
  esCosecha?: boolean;
  /** Solo donde lo usual es pagar a destajo. */
  unidad?: string;
  /** Si la ventana la trae sin marcar. */
  sinMarcar?: boolean;
  /** Ya viene en el catálogo inicial: no se crea, solo se le ofrece la unidad. */
  soloSiExiste?: boolean;
  /** Solo se ofrece a las cuentas que llevan Ganadería. */
  deGanado?: boolean;
}

export type ClaveDeListaDeLabores = 'tabaco' | 'milpa' | 'papaya';

export interface ListaDeLabores {
  clave: ClaveDeListaDeLabores;
  nombre: string;
  labores: readonly LaborSugerida[];
}

const CULTURALES = 'Labores culturales';
const COSECHA = 'Cosecha';
const CURADO = 'Curado y clasificación';
const SEMILLERO: LaborSugerida = { nombre: 'Semillero', rubro: 'Siembra', aplicaInsumos: true };
const TRASPLANTE: LaborSugerida = { nombre: 'Trasplante', rubro: 'Siembra', aplicaInsumos: true };
const LIMPIA: LaborSugerida = { nombre: 'Limpia', rubro: CULTURALES };
const CALZA: LaborSugerida = { nombre: 'Calza', rubro: CULTURALES };

const TABACO: readonly LaborSugerida[] = [
  SEMILLERO,
  TRASPLANTE,
  CALZA,
  LIMPIA,
  { nombre: 'Capado', rubro: CULTURALES },
  { nombre: 'Deshije de tabaco', rubro: CULTURALES },
  { nombre: 'Corte de mata', rubro: COSECHA, esCosecha: true, sinMarcar: true },
  { nombre: 'Enfardado', rubro: CURADO, aplicaInsumos: true },
  { nombre: 'Ensartado', rubro: CURADO, unidad: 'sarta', soloSiExiste: true },
];

const MILPA: readonly LaborSugerida[] = [
  LIMPIA,
  CALZA,
  { nombre: 'Dobla', rubro: CULTURALES },
  { nombre: 'Tapisca', rubro: COSECHA, esCosecha: true },
  { nombre: 'Desgrane', rubro: COSECHA, unidad: 'quintal' },
  { nombre: 'Secado', rubro: COSECHA, sinMarcar: true },
  { nombre: 'Corte para silo', rubro: COSECHA, esCosecha: true, deGanado: true },
];

const PAPAYA: readonly LaborSugerida[] = [
  SEMILLERO,
  { nombre: 'Ahoyado', rubro: 'Preparación de tierra', unidad: 'hoyo' },
  TRASPLANTE,
  LIMPIA,
  { nombre: 'Sexado', rubro: CULTURALES },
  { nombre: 'Raleo de fruta', rubro: CULTURALES },
  { nombre: 'Deshoje de papaya', rubro: CULTURALES },
  { nombre: 'Arranque de enfermas', rubro: 'Control fitosanitario' },
  { nombre: 'Empaque', rubro: COSECHA, aplicaInsumos: true, unidad: 'caja', sinMarcar: true },
  { nombre: 'Corte', rubro: COSECHA, esCosecha: true, unidad: 'caja', soloSiExiste: true },
];

export const LISTAS_DE_LABORES: readonly ListaDeLabores[] = [
  { clave: 'tabaco', nombre: 'Tabaco', labores: TABACO },
  { clave: 'milpa', nombre: 'Milpa', labores: MILPA },
  { clave: 'papaya', nombre: 'Papaya', labores: PAPAYA },
];

export const CLAVES_DE_LISTAS_DE_LABORES = ['tabaco', 'milpa', 'papaya'] as const;
