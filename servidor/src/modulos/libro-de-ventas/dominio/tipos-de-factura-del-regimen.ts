/**
 * Qué facturas puede emitir la empresa según su régimen en la **fecha de emisión**. Es la única tabla: la usan el
 * registro (que exige confirmar o impide) y las pantallas, que la consultan en vez de copiarla.
 */
import { NoAfiliadoNoEmiteFacturas, TipoDeFacturaFueraDelRegimen } from './errores-de-documento.js';
import { FAMILIAS_DEL_REGIMEN, REGIMENES_DEROGADOS, type RegimenDeIva } from './regimen-de-la-empresa.js';
import {
  CODIGOS_DTE_DE_LA_FAMILIA,
  FAMILIAS_DEROGADAS,
  type TipoDeDocumento,
  type TipoDte,
} from './tipos-de-documento.js';

/** Las familias que son una factura que la empresa emite (ni notas, ni recibos, ni la especial del comprador). */
export const FAMILIAS_DE_FACTURA = [
  'factura',
  'factura_cambiaria',
  'factura_pequeno_contribuyente',
  'factura_pequeno_contribuyente_electronico',
  'factura_contribuyente_agropecuario',
  'factura_primario_pecuario',
] as const satisfies readonly TipoDeDocumento[];

const esFactura = (familia: TipoDeDocumento) => (FAMILIAS_DE_FACTURA as readonly string[]).includes(familia);

export interface TiposParaLaFecha {
  regimenIva: RegimenDeIva | null;
  /** El que se ofrece escrito de entrada; `null` si el sistema no puede adivinarlo. */
  propuesto: TipoDte | null;
  /** Los que caben en el régimen. */
  ofrecidos: TipoDte[];
  /** Por qué no cabe ninguno; `null` si hay alguno. */
  motivoSinTipos: string | null;
  /** Por cada tipo que no cabe pero se puede registrar confirmándolo, qué decirle al usuario. */
  avisos: Partial<Record<TipoDte, string>>;
}

export const SIN_REGIMEN_DECLARADO =
  'Su empresa no tiene datos fiscales declarados para esa fecha: declárelos antes de registrar facturas.';
export const NO_AFILIADO_SIN_FACTURAS =
  'Su empresa figura como no afiliada al IVA y no puede emitir facturas. Si la factura existe, corrija el régimen en Datos fiscales.';
const DEROGADO =
  'El Decreto 31-2024 derogó ese régimen y esas facturas desde esa fecha. Los datos fiscales los corrige quien administra la empresa.';

/** Cómo se dice «su empresa…» en cada régimen. */
const SU_EMPRESA: Record<RegimenDeIva, string> = {
  general: 'estaba en el régimen general del IVA',
  pequeno_contribuyente: 'era pequeño contribuyente',
  pequeno_contribuyente_electronico: 'era pequeño contribuyente electrónico',
  contribuyente_agropecuario: 'era contribuyente agropecuario',
  primario_pecuario: 'estaba en el régimen primario y pecuario',
  no_afiliado: 'no estaba afiliada al IVA',
};

const PROPUESTOS: Partial<Record<RegimenDeIva, TipoDte>> = {
  general: 'FACT',
  pequeno_contribuyente: 'FPEQ',
};

const MESES = [
  ...['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio'],
  ...['julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
];

const mesDe = (fecha: string) => `${MESES[Number(fecha.slice(5, 7)) - 1]} de ${fecha.slice(0, 4)}`;

const conO = (codigos: readonly string[]) =>
  codigos.length < 2 ? codigos.join('') : `${codigos.slice(0, -1).join(', ')} o ${codigos.at(-1)}`;

const TODOS_LOS_CODIGOS = FAMILIAS_DE_FACTURA.flatMap((familia) =>
  CODIGOS_DTE_DE_LA_FAMILIA[familia].map((codigo) => ({ familia, codigo: codigo as TipoDte })),
);

const codigosDelRegimen = (regimen: RegimenDeIva): TipoDte[] =>
  TODOS_LOS_CODIGOS.filter(({ familia }) => FAMILIAS_DEL_REGIMEN[regimen].includes(familia)).map((c) => c.codigo);

const esGeneral = (codigo: TipoDte) => codigo === 'FACT' || codigo === 'FCAM';

/** Lo que conviene saber según el caso, después de decir lo que sí corresponde. */
function consejo(regimen: RegimenDeIva, codigo: TipoDte): string {
  if (regimen === 'pequeno_contribuyente' && esGeneral(codigo)) {
    return ` Si de verdad dice ${codigo}, consulte a su contador: lo normal es anularla en la SAT y emitir la FPEQ.`;
  }
  if (regimen === 'primario_pecuario' && esGeneral(codigo)) {
    return ' Regístrela así solo si su empresa también está inscrita en el régimen general.';
  }
  if (regimen === 'general') return ' Si la registra así, la SAT podría exigirle el IVA.';
  return '';
}

function avisoDe(
  regimen: RegimenDeIva,
  codigo: TipoDte,
  { fecha, ofrecidos }: { fecha: string; ofrecidos: TipoDte[] },
) {
  const iva = regimen === 'general' ? 'con IVA' : 'sin IVA';
  return (
    `En ${mesDe(fecha)} su empresa ${SU_EMPRESA[regimen]}: le corresponde ${conO(ofrecidos)}, ${iva}. ` +
    `Lea el tipo que trae impreso la factura.${consejo(regimen, codigo)}`
  );
}

const sinTipos = (regimenIva: RegimenDeIva | null, motivoSinTipos: string): TiposParaLaFecha => ({
  ...{ regimenIva, propuesto: null, ofrecidos: [], avisos: {} },
  motivoSinTipos,
});

export interface SituacionDeLaFecha {
  regimen: RegimenDeIva | null;
  fecha: string;
  fechaDeDerogacion: string;
}

export function tiposParaLaFecha({ regimen, fecha, fechaDeDerogacion }: SituacionDeLaFecha): TiposParaLaFecha {
  if (regimen === null) return sinTipos(null, SIN_REGIMEN_DECLARADO);
  if (regimen === 'no_afiliado') return sinTipos(regimen, NO_AFILIADO_SIN_FACTURAS);
  const derogada = fecha >= fechaDeDerogacion;
  if (derogada && REGIMENES_DEROGADOS.includes(regimen)) return sinTipos(regimen, DEROGADO);
  const ofrecidos = codigosDelRegimen(regimen);
  const confirmables = TODOS_LOS_CODIGOS.filter(
    ({ familia, codigo }) => !ofrecidos.includes(codigo) && !(derogada && FAMILIAS_DEROGADAS.includes(familia)),
  );
  const avisos = Object.fromEntries(
    confirmables.map(({ codigo }) => [codigo, avisoDe(regimen, codigo, { fecha, ofrecidos })]),
  );
  return { regimenIva: regimen, propuesto: PROPUESTOS[regimen] ?? null, ofrecidos, motivoSinTipos: null, avisos };
}

/** Lo del documento que dice qué factura es. */
export interface FacturaPorRevisar {
  tipo: TipoDeDocumento;
  /** Sin él (papel sin FEL), el aviso nombra el primero de su familia. */
  tipoDte: TipoDte | null;
  fechaEmision: string;
}

export interface CircunstanciasDeLaFactura {
  regimen: RegimenDeIva;
  /** Quien registra dijo que la factura dice ese tipo. */
  confirmado: boolean;
  /** Viene de la bandeja de la SAT: el tipo lo dio ella y solo se avisa. */
  deLaSat: boolean;
}

/**
 * Exige confirmar (o impide) la factura que no es la del régimen del mes.
 * @returns el motivo del rastro si pasa porque se confirmó; si no, `null`.
 * @throws NoAfiliadoNoEmiteFacturas o TipoDeFacturaFueraDelRegimen.
 */
export function exigirTipoDelRegimen(
  { tipo, tipoDte, fechaEmision }: FacturaPorRevisar,
  { regimen, confirmado, deLaSat }: CircunstanciasDeLaFactura,
): string | null {
  if (deLaSat || !esFactura(tipo)) return null;
  if (regimen === 'no_afiliado') throw new NoAfiliadoNoEmiteFacturas(NO_AFILIADO_SIN_FACTURAS);
  if (FAMILIAS_DEL_REGIMEN[regimen].includes(tipo)) return null;
  if (confirmado) {
    return `tipo_de_factura_fuera_del_regimen: ${tipoDte ?? tipo} en régimen ${regimen} (${fechaEmision.slice(0, 7)})`;
  }
  const codigo = tipoDte ?? (CODIGOS_DTE_DE_LA_FAMILIA[tipo][0] as TipoDte);
  const situacion = { fecha: fechaEmision, ofrecidos: codigosDelRegimen(regimen) };
  throw new TipoDeFacturaFueraDelRegimen(avisoDe(regimen, codigo, situacion));
}
