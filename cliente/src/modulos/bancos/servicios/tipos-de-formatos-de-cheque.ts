/**
 * La forma de un formato de impresión de cheques tal como la manda el servidor (en milímetros y puntos). La lista de
 * campos es cerrada: no hay un campo de texto libre en la cara del cheque.
 */

export const CLAVES_DE_PLANTILLA = [
  'voucher_carta_arriba',
  'voucher_carta_en_medio',
  'cheque_suelto',
  'cheque_suelto_casillas',
] as const;

export type ClaveDePlantilla = (typeof CLAVES_DE_PLANTILLA)[number];

export type Alineacion = 'izquierda' | 'centro' | 'derecha';

export interface CampoDeCheque {
  xMm: number;
  yMm: number;
  anchoMm: number;
  tamanoPt?: number;
  visible: boolean;
}

export interface CampoAlineable extends CampoDeCheque {
  alineacion?: Alineacion;
}

export interface CampoDeLeyenda extends CampoDeCheque {
  /** El formulario ya trae la leyenda impresa. */
  preimpreso: boolean;
}

export interface SegundaLineaDeLetras {
  xMm: number;
  yMm: number;
  anchoMm: number;
}

export type FechaDeCheque =
  | { modo: 'texto'; lugarYFecha: CampoAlineable }
  | { modo: 'casillas'; lugar: CampoDeCheque | null; dia: CampoDeCheque; mes: CampoDeCheque; anio: CampoDeCheque };

export interface FormatoDeCheque {
  papel: { anchoMm: number; altoMm: number };
  desplazamiento: { xMm: number; yMm: number };
  letra: { familia: 'monoespaciada'; tamanoPt: number };
  fecha: FechaDeCheque;
  beneficiario: CampoDeCheque;
  montoEnNumeros: CampoDeCheque;
  montoEnLetras: CampoDeCheque & { segundaLinea: SegundaLineaDeLetras | null };
  noNegociable: CampoDeLeyenda;
  paraAbonoEnCuenta: CampoDeLeyenda;
  talonFecha: CampoAlineable | null;
  talonBeneficiario: CampoAlineable | null;
  talonMonto: CampoAlineable | null;
  talonConcepto: CampoAlineable | null;
  /** Dónde va el comprobante dentro de la hoja; `null` = en hoja carta aparte. */
  comprobante: { yMm: number; altoMm: number } | null;
}

export interface PlantillaDeCheque {
  clave: ClaveDePlantilla;
  /** La versión vigente de la base (la última activa). */
  version: number;
  nombre: string;
  descripcion: string;
  formato: FormatoDeCheque;
}

/** Un formato guardado de la cuenta. `ajustes` es solo lo que difiere de su plantilla de fábrica. */
export interface FormatoDeChequeGuardado {
  id: string;
  nombre: string;
  base: ClaveDePlantilla;
  /** La versión de la base en que el formato quedó fijo; la nueva se adopta con «Ver y adoptar». */
  versionDeBase: number;
  ajustes: Record<string, unknown>;
  /** La huella actual del formato es la que se probó (cambiar la base adoptada o los ajustes lo deja sin probar). */
  probado: boolean;
  probadoEn: string | null;
  activo: boolean;
  chequerasQueLoUsan: number;
  /** Hay una versión más nueva de la base que la fijada; `motivo` es lo que escribió soporte (se muestra como texto). */
  versionNueva: { version: number; motivo: string | null } | null;
}

export interface FormatoDeChequeDetalle extends FormatoDeChequeGuardado {
  /** Las medidas ya resueltas; `null` si el formato está dañado. */
  resuelto: FormatoDeCheque | null;
  danado: boolean;
}

export interface DatosDeFormatoDeCheque {
  nombre: string;
  base: ClaveDePlantilla;
  ajustes: Record<string, unknown>;
}

/** Un texto ya armado por el servidor (con su relleno) y su lugar en el papel: el cliente solo lo dibuja. */
export interface CampoArmado {
  clave: string;
  xMm: number;
  yMm: number;
  anchoMm: number;
  tamanoPt: number;
  alineacion: Alineacion;
  texto: string;
}

export interface ChequeArmado {
  papel: FormatoDeCheque['papel'];
  desplazamiento: FormatoDeCheque['desplazamiento'];
  letra: FormatoDeCheque['letra'];
  campos: CampoArmado[];
  avisos: string[];
}

/** La hoja de prueba de alineación. */
export interface PruebaDeAlineacion {
  nombre: string;
  probado: boolean;
  /** Identifica el formato impreso: se manda al confirmar para que no valga si cambió. */
  huella: string;
  cheque: ChequeArmado;
  reglaMm: number;
}

/** Las tres capas del formato de una chequera, lo que se imprime y si está probado (`GET /bancos/chequeras/:id/formato`). */
export interface FormatoDeLaChequeraDetalle {
  chequeraId: string;
  nombre: string;
  base: { clave: string; version: number };
  capas: {
    base: FormatoDeCheque;
    ajustesDeLaCuenta: Record<string, unknown>;
    ajusteDeLaChequera: Record<string, unknown>;
  };
  /** Base + cuenta + chequera: lo que se imprime. */
  resuelto: FormatoDeCheque;
  /** De qué capa sale cada hoja del resuelto: `beneficiario.xMm` → `chequera`. */
  origenes: Record<string, 'base' | 'cuenta' | 'chequera'>;
  huella: string;
  probado: boolean;
  /** Por qué no está probado; `null` si lo está. */
  motivoSinProbar: string | null;
  /** Hojas del ajuste fino que ya no tienen dónde aplicarse: se quitan al guardar. */
  huerfanos: string[];
  /** Versión nueva de la base, base retirada y ajuste huérfano; no bloquean. */
  avisos: string[];
}
