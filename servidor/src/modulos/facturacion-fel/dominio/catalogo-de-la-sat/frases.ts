import { FUENTE_DE_FRASES, porConfirmar, type DatoDeLaSat } from './dato.js';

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
  'Entidades fiscalizadas por la SIB, art. 7 núm. 4',
  'Cooperativas, art. 7 núm. 5',
  'Donaciones, art. 7 núm. 9',
  'Cuotas de asociaciones, art. 7 núm. 10',
  'Servicios exentos, art. 7 núm. 13',
  'Activos de bancos, art. 7 núm. 14',
  'Centros educativos, art. 8 núm. 1',
  'Medicamentos genéricos, art. 7 núm. 15',
  'Vehículos usados, art. 55',
  'Maquilas, Decreto 29-89',
  'Zonas francas, Decreto 65-89',
  'Vivienda, art. 7 núm. 12',
  'Títulos y acciones, art. 7 núm. 6',
  'Ventas al menudeo en mercados, art. 7 núm. 11',
  'Universidades, art. 8 núm. 2',
  'Zolic, art. 32 lit. c',
  'Exentos con resolución específica',
  'Faltante de inventario, art. 3 núm. 7',
  'Emprendimiento, art. 35 de su ley',
];

/** Exportar pide complementos que esta versión no arma: se bloquea antes de vender. */
export const ESCENARIO_DE_EXPORTACION = 1;

const FRASES: readonly FraseDeLaSat[] = [
  frase(1, 1, 'Sujeto a pagos trimestrales ISR'),
  frase(1, 2, 'Sujeto a retención definitiva ISR'),
  frase(1, 3, 'Sujeto a pago directo ISR (número de resolución y fecha)'),
  frase(1, 4, 'Exento del ISR'),
  frase(2, 1, 'Agente de Retención del IVA'),
  frase(3, 1, 'No genera derecho a crédito fiscal'),
  frase(5, 1, 'Factura especial (art. 52 Ley del IVA)'),
  ...BASES_DE_EXENCION.map((base, indice) => frase(4, indice + 1, base)),
  frase(9, 22, 'Nota de crédito emitida fuera del plazo'),
];

/** Las versiones de cada frase por su clave `tipo-escenario`. Las de los tipos 6 y 7 (regímenes derogados) no se emiten. */
export const CATALOGO_DE_FRASES: ReadonlyMap<string, readonly FraseDeLaSat[]> = new Map(
  FRASES.map((una) => [claveDeFrase(una), [una]]),
);
