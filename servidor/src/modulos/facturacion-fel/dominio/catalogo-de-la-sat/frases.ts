import { FUENTE_DE_FRASES, FUENTE_DEL_DISENO, porConfirmar, type DatoDeLaSat } from './dato.js';

export interface Frase {
  tipo: number;
  escenario: number;
}

export interface FraseDeLaSat extends DatoDeLaSat, Frase {
  /** Nombre corto para reconocerla; el texto oficial completo se copia al cotejar (paso R1). */
  texto: string;
}

export const claveDeFrase = ({ tipo, escenario }: Frase) => `${tipo}-${escenario}`;

const frase = (tipo: number, escenario: number, texto: string): FraseDeLaSat => ({
  ...porConfirmar(FUENTE_DE_FRASES),
  tipo,
  escenario,
  texto,
});

/** Tipo 4: la base legal de cada exención, por número de escenario. */
const BASES_DE_EXENCION = [
  'Exportaciones, art. 7 núm. 2 Ley del IVA',
  'Servicios que presten las instituciones fiscalizadas por la SIB. Exenta del IVA (art. 7 núm. 4 Ley del IVA)',
  'Cooperativas, art. 7 núm. 5',
  'Donaciones, art. 7 núm. 9',
  'Cuotas de asociaciones, art. 7 núm. 10',
  'Servicios exentos, art. 7 núm. 13',
  'Activos de bancos, art. 7 núm. 14',
  'Centros educativos, art. 8 núm. 1',
  'Medicamentos genéricos o antirretrovirales. Exenta del IVA (art. 7 núm. 15 Ley del IVA)',
  'Vehículos. Esta factura no incluye IVA (art. 55 Ley del IVA)',
  'Operaciones específicas de maquilas. No afecta al IVA (Decreto 29-89 Ley de Maquila)',
  'Zonas francas, Decreto 65-89',
  'Vivienda, art. 7 núm. 12',
  'Títulos y acciones, art. 7 núm. 6',
  'Ventas al menudeo en mercados, art. 7 núm. 11',
  'Universidades, art. 8 núm. 2',
  'Zolic, art. 32 lit. c',
  'Ventas a exentos con resolución específica. (Contribuyentes con resoluciones específicas de exención al IVA)',
  'Exenta del IVA (art. 3 num. 7 Ley del IVA)',
  'Aportes (art. 35 Ley de Fortalecimiento al Emprendimiento)',
];

/** Exportar pide complementos que esta versión no arma: se bloquea antes de vender. */
export const ESCENARIO_DE_EXPORTACION = 1;

/** Las bases legales que se pueden elegir en un producto exento; exportar todavía no se factura. */
export const ESCENARIOS_DE_EXENCION = BASES_DE_EXENCION.map((texto, indice) => ({ numero: indice + 1, texto })).filter(
  ({ numero }) => numero !== ESCENARIO_DE_EXPORTACION,
);

const FRASES: readonly FraseDeLaSat[] = [
  frase(1, 1, 'Sujeto a pagos trimestrales ISR'),
  frase(1, 2, 'Sujeto a retención definitiva ISR'),
  frase(1, 3, 'Sujeto a pago directo ISR (número de resolución y fecha)'),
  frase(1, 4, 'Exento del ISR'),
  frase(2, 1, 'Agente de Retención del IVA'),
  frase(3, 1, 'No genera derecho a crédito fiscal'),
  frase(5, 1, 'Factura especial (art. 52 Ley del IVA)'),
  ...BASES_DE_EXENCION.map((base, indice) => frase(4, indice + 1, base)),
  // No está en el catálogo de frases de la SAT, que solo trae los tipos 1 a 7: se toma del diseño (paso R1).
  { ...frase(9, 22, 'Nota de crédito emitida fuera del plazo'), fuente: FUENTE_DEL_DISENO },
];

/** Las versiones de cada frase por su clave `tipo-escenario`. Las de los tipos 6 y 7 (regímenes derogados) no se emiten. */
export const CATALOGO_DE_FRASES: ReadonlyMap<string, readonly FraseDeLaSat[]> = new Map(
  FRASES.map((una) => [claveDeFrase(una), [una]]),
);
