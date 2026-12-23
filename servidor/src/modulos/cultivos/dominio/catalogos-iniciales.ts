import type { DatosDeCultivo } from './cultivo.js';

/** Los rubros de costo con que arranca cada empresa (§3.1 y §22.4); solo son un punto de partida. */
export const RUBROS_INICIALES: readonly string[] = [
  'Preparación de tierra',
  'Siembra',
  'Fertilización',
  'Control fitosanitario',
  'Labores culturales',
  'Cosecha',
  'Arrendamiento',
  'Riego',
  'Transporte',
  'Otros',
  'Curado y clasificación',
  'Ensilado',
];

export interface TipoDeLaborInicial {
  nombre: string;
  rubro: string;
  aplicaInsumos?: boolean;
  esCosecha?: boolean;
  esTransformacion?: boolean;
}

/** Los tipos de labor con que arranca cada empresa, con el rubro al que cargan su costo (§5.4 y §22.4). */
export const TIPOS_DE_LABOR_INICIALES: readonly TipoDeLaborInicial[] = [
  { nombre: 'Preparación de suelo', rubro: 'Preparación de tierra' },
  { nombre: 'Siembra', rubro: 'Siembra', aplicaInsumos: true },
  { nombre: 'Resiembra', rubro: 'Siembra', aplicaInsumos: true },
  { nombre: 'Fertilización', rubro: 'Fertilización', aplicaInsumos: true },
  { nombre: 'Fumigación', rubro: 'Control fitosanitario', aplicaInsumos: true },
  { nombre: 'Control de malezas', rubro: 'Labores culturales', aplicaInsumos: true },
  { nombre: 'Chapeo', rubro: 'Labores culturales' },
  { nombre: 'Riego', rubro: 'Riego' },
  { nombre: 'Poda', rubro: 'Labores culturales' },
  { nombre: 'Corte', rubro: 'Cosecha', esCosecha: true },
  { nombre: 'Acarreo', rubro: 'Cosecha' },
  { nombre: 'Corte de hoja', rubro: 'Cosecha', esCosecha: true },
  { nombre: 'Ensartado', rubro: 'Curado y clasificación' },
  { nombre: 'Curado', rubro: 'Curado y clasificación', esTransformacion: true },
  { nombre: 'Clasificación', rubro: 'Curado y clasificación' },
  { nombre: 'Picado y ensilado', rubro: 'Ensilado', esTransformacion: true },
];

/** Los destinos con que arranca cada empresa (§22.3). */
export const DESTINOS_INICIALES: readonly string[] = ['Grano', 'Silo', 'Forraje verde', 'Elote'];

/**
 * Lo que sin Ganadería se siembra inactivo: queda en su catálogo, pero no se propone al anotar (MOD-VIS-2). Si la
 * cuenta enciende Ganadería después, se activa una sola vez lo que nadie haya editado.
 */
export const CATALOGOS_DE_GANADO = {
  rubros: ['Ensilado'],
  tiposDeLabor: ['Picado y ensilado'],
  destinos: ['Silo', 'Forraje verde'],
} as const satisfies Record<string, readonly string[]>;

/** La línea que avisa de los destinos que se activaron al encender Ganadería; sin ninguno, no hay aviso. */
export function avisoDeDestinosActivados(nombres: readonly string[]): string | null {
  if (nombres.length === 0) return null;
  if (nombres.length === 1) return `Se activó el destino ${nombres[0]}`;
  return `Se activaron los destinos ${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}

type CultivoInicial = Pick<DatosDeCultivo, 'nombre' | 'clase'> & Partial<DatosDeCultivo>;

const anual = (nombre: string, diasDeCiclo: number, extra: Partial<DatosDeCultivo> = {}): CultivoInicial => ({
  nombre,
  clase: 'anual',
  diasDeCiclo,
  ...extra,
});

const queDura = (nombre: string, clase: DatosDeCultivo['clase'], extra: Partial<DatosDeCultivo>): CultivoInicial => ({
  nombre,
  clase,
  ...extra,
});

/**
 * Los cultivos comunes de Guatemala con tiempos y rendimientos **sugeridos** (§22.11). La empresa los cambia o agrega
 * los suyos: el sistema nunca impone un tiempo, solo avisa con lo que ella configure.
 */
export const CULTIVOS_INICIALES: readonly CultivoInicial[] = [
  anual('Maíz', 150, { unidadDeRendimiento: 'quintal', rendimientoEsperado: '40' }),
  anual('Frijol', 90, { unidadDeRendimiento: 'quintal', rendimientoEsperado: '15' }),
  anual('Milpa (maíz y frijol)', 150, { unidadDeRendimiento: 'quintal' }),
  anual('Tabaco', 120, { unidadDeRendimiento: 'quintal' }),
  anual('Tomate', 110, { unidadDeRendimiento: 'caja' }),
  anual('Chile pimiento', 120, { unidadDeRendimiento: 'caja' }),
  anual('Papa', 120, { unidadDeRendimiento: 'quintal' }),
  queDura('Papaya', 'semipermanente', {
    tratamientoDeSiembra: 'ciclo_productivo',
    mesesDeFormacion: 8,
    diasAPrimeraCosecha: 270,
    vidaProductivaMeses: 30,
    unidadDeRendimiento: 'libra',
  }),
  queDura('Piña', 'semipermanente', {
    tratamientoDeSiembra: 'ciclo_productivo',
    mesesDeFormacion: 14,
    diasAPrimeraCosecha: 450,
    vidaProductivaMeses: 36,
    unidadDeRendimiento: 'unidad',
  }),
  queDura('Plátano', 'semipermanente', {
    tratamientoDeSiembra: 'ciclo_productivo',
    mesesDeFormacion: 9,
    diasAPrimeraCosecha: 300,
    vidaProductivaMeses: 48,
    unidadDeRendimiento: 'racimo',
  }),
  queDura('Banano', 'permanente', {
    tratamientoDeSiembra: 'plantacion',
    mesesDeFormacion: 9,
    diasAPrimeraCosecha: 300,
    vidaProductivaMeses: 120,
    unidadDeRendimiento: 'caja',
  }),
  queDura('Café', 'permanente', {
    mesesDeFormacion: 36,
    diasAPrimeraCosecha: 1095,
    vidaProductivaMeses: 240,
    unidadDeRendimiento: 'quintal',
    rendimientoEsperado: '20',
  }),
  queDura('Aguacate', 'permanente', {
    mesesDeFormacion: 48,
    diasAPrimeraCosecha: 1460,
    vidaProductivaMeses: 360,
    unidadDeRendimiento: 'unidad',
  }),
  queDura('Caña de azúcar', 'permanente', {
    mesesDeFormacion: 12,
    diasAPrimeraCosecha: 365,
    vidaProductivaMeses: 60,
    unidadDeRendimiento: 'tonelada',
  }),
  queDura('Cardamomo', 'permanente', {
    mesesDeFormacion: 30,
    diasAPrimeraCosecha: 900,
    vidaProductivaMeses: 180,
    unidadDeRendimiento: 'quintal',
  }),
];

/** Completa lo que un cultivo inicial no trae: sin valor, no se sugiere nada. */
export function datosDeCultivoInicial(inicial: CultivoInicial): DatosDeCultivo {
  return {
    nombreCientifico: null,
    tratamientoDeSiembra: null,
    diasDeCiclo: null,
    mesesDeFormacion: null,
    diasAPrimeraCosecha: null,
    vidaProductivaMeses: null,
    unidadDeRendimiento: null,
    rendimientoEsperado: null,
    activo: true,
    ...inicial,
  };
}
