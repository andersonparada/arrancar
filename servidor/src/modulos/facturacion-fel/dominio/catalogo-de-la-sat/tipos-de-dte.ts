import { FUENTE_DE_ESQUEMAS, FUENTE_DEL_DISENO, porConfirmar, type DatoDeLaSat } from './dato.js';

export const TIPOS_DE_DTE_EMITIBLES = [
  'FACT',
  'FCAM',
  'FPEQ',
  'FCAP',
  'FARP',
  'FCRP',
  'FPEC',
  'FCPC',
  'NCRE',
  'NDEB',
  'NABN',
] as const;
export type TipoDeDteEmitible = (typeof TIPOS_DE_DTE_EMITIBLES)[number];

/** Se reconocen al leer, pero esta versión no los emite. */
export const TIPOS_DE_DTE_NO_EMITIBLES = ['FESP', 'RECI', 'RDON', 'FEPE', 'RANT', 'NEV'] as const;

export const esTipoEmitible = (tipo: string): tipo is TipoDeDteEmitible =>
  (TIPOS_DE_DTE_EMITIBLES as readonly string[]).includes(tipo);

/** Las notas siguen al emisor y a la factura que corrigen. */
export type GrupoDeEmisor = 'general' | 'pequeno_contribuyente' | 'agropecuario' | 'el_de_la_factura';

export interface TipoDeDte extends DatoDeLaSat {
  emisor: GrupoDeEmisor;
  /** `unidad_gravable`: cada línea lleva su bloque de impuesto; `sin_bloque`: el XML no lleva impuestos. */
  iva: 'unidad_gravable' | 'sin_bloque' | 'el_de_la_factura';
  /** Las reglas de frases que aplican, además de la de las líneas exentas. */
  frases: readonly ('isr' | 'agente_de_iva' | 'sin_credito_fiscal' | 'exencion' | 'nota_tardia')[];
  consumidorFinal: 'bajo_el_tope' | 'no';
  abonos: boolean;
  referencia: boolean;
}

type Forma = Omit<TipoDeDte, keyof DatoDeLaSat>;

const tipo = (forma: Forma, fuente = FUENTE_DEL_DISENO): readonly TipoDeDte[] => [
  { ...porConfirmar(fuente), ...forma },
];

const SIN_COMPLEMENTO = { abonos: false, referencia: false } as const;
const CAMBIARIA = { abonos: true, referencia: false, consumidorFinal: 'no' } as const;

const general: Forma = {
  emisor: 'general',
  iva: 'unidad_gravable',
  frases: ['isr', 'agente_de_iva', 'exencion'],
  consumidorFinal: 'bajo_el_tope',
  ...SIN_COMPLEMENTO,
};
const pequeno: Forma = {
  emisor: 'pequeno_contribuyente',
  iva: 'sin_bloque',
  frases: ['sin_credito_fiscal'],
  consumidorFinal: 'bajo_el_tope',
  ...SIN_COMPLEMENTO,
};
/** Los del régimen primario y pecuario no están en el esquema público, anterior al Decreto 31-2024. */
const agropecuario: Forma = { ...pequeno, emisor: 'agropecuario', consumidorFinal: 'no' };
const nota: Forma = {
  emisor: 'el_de_la_factura',
  iva: 'el_de_la_factura',
  frases: ['nota_tardia'],
  consumidorFinal: 'no',
  abonos: false,
  referencia: true,
};

/** Lo que el XML pide según el tipo. Qué factura cabe en cada régimen lo dice el Libro de ventas, no esta tabla. */
export const CATALOGO_DE_TIPOS: Readonly<Record<TipoDeDteEmitible, readonly TipoDeDte[]>> = {
  FACT: tipo(general, FUENTE_DE_ESQUEMAS),
  FCAM: tipo({ ...general, ...CAMBIARIA }, FUENTE_DE_ESQUEMAS),
  FPEQ: tipo(pequeno, FUENTE_DE_ESQUEMAS),
  FCAP: tipo({ ...pequeno, ...CAMBIARIA }, FUENTE_DE_ESQUEMAS),
  FARP: tipo(agropecuario),
  FCRP: tipo({ ...agropecuario, ...CAMBIARIA }),
  FPEC: tipo(agropecuario),
  FCPC: tipo({ ...agropecuario, ...CAMBIARIA }),
  NCRE: tipo(nota, FUENTE_DE_ESQUEMAS),
  NDEB: tipo(nota, FUENTE_DE_ESQUEMAS),
  NABN: tipo({ ...nota, iva: 'sin_bloque', frases: [] }),
};
