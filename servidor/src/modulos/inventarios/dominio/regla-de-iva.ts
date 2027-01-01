import { CAUSA_DE_MERMA, CAUSAS_EXCEPTUADAS } from './ajuste.js';
import type { CausaDeSalidaEspecial } from './documento.js';

/**
 * Los regímenes de IVA que tienen débito fiscal (V-3): solo el general. Sin débito: pequeño contribuyente (también el
 * electrónico), contribuyente agropecuario (5 % sobre ingresos), primario pecuario (derogado) y no afiliado. La regla
 * pregunta por esta lista y no excluye un régimen suelto: uno nuevo nace sin débito hasta que se agregue aquí.
 */
export const REGIMENES_DE_IVA_CON_DEBITO: readonly string[] = ['general'];

/** Lo que pasó y puede ser un hecho generador del IVA (§6.8). */
export type HechoDeIva =
  | { tipo: 'faltante'; causa: string; conSoporte: boolean }
  | { tipo: 'salida_especial'; causa: CausaDeSalidaEspecial }
  | { tipo: 'merma_normal'; perecedero: boolean; conSoporte: boolean }
  | { tipo: 'sin_iva' };

export interface ResultadoDeIva {
  requiereFactura: boolean;
  /** Merma normal de un perecedero: el dictamen respalda ante el ISR, el IVA lo confirma el contador. */
  porConfirmar?: boolean;
  avisos: string[];
}

export const AVISO_SIN_DATOS_FISCALES =
  'La empresa no tiene datos fiscales: se asumió el régimen general del IVA para calcular si requiere factura.';

/** Con débito fiscal (o sin datos fiscales) se dice qué documento pide la ley según lo que pasó. */
const DOCUMENTOS_DEL_SOPORTE =
  'Para quedar «con soporte», un faltante por vencimiento, caso fortuito o fuerza mayor, robo o hurto lleva el número y el archivo de su documento antes de aprobarse: en un vencimiento, el acta de un auditor de la SAT o un acta notarial; en un caso fortuito o de fuerza mayor, el acta notarial; en un robo o hurto, la certificación de la denuncia ratificada y, si estaba asegurado, la liquidación de la aseguradora. Únalos en un solo PDF.';

/**
 * Sin débito fiscal no hay factura que evitar: basta decir que la pérdida lleva su documento (T-7: el soporte también
 * importa para el ISR), sin el detalle de actas y certificaciones.
 */
export const AVISO_DE_SOPORTE_SIN_DEBITO =
  'Para quedar «con soporte», esta pérdida lleva el número y el archivo (un solo PDF) del acta o la denuncia que la respalda, antes de aprobarse. Su contador le dice cuál sirve.';

/** El aviso con débito fiscal o sin datos fiscales, donde además queda la marca. */
export const AVISO_DE_SOPORTE_ANTES_DE_APROBAR = `${DOCUMENTOS_DEL_SOPORTE} Si falta uno, quedará marcado «Requiere factura».`;

/** Sale al aprobar un faltante exceptuado sin soporte: completarlo después ya no quita la marca. */
export const AVISO_APROBADO_SIN_SOPORTE =
  'Hay faltantes por vencimiento, caso fortuito o robo aprobados sin soporte: quedaron marcados «Requiere factura». Emita su factura; completar el soporte después no quita la marca. Si el acta o la denuncia ratificada está en trámite, consulte a su contador antes de facturar y de declarar el IVA de ese mes.';

/** Sale al aprobar un faltante sin causa que lo exceptúe. */
export const AVISO_APROBADO_CON_IVA_POR_SU_CAUSA =
  'Hay faltantes que llevan IVA por su causa: quedaron marcados «Requiere factura». Emita la factura, con base en su costo.';

const esCausaExceptuada = (causa: string): boolean => (CAUSAS_EXCEPTUADAS as readonly string[]).includes(causa);

/** Si el hecho exige factura en un régimen con débito: el faltante sin causa exceptuada o sin soporte, y toda salida especial. */
function exigeFactura(hecho: HechoDeIva): boolean {
  if (hecho.tipo === 'salida_especial') return true;
  if (hecho.tipo === 'sin_iva') return false;
  if (hecho.tipo === 'merma_normal') return !hecho.perecedero;
  // La merma que se revisa como faltante (al quitar su acta) no cambia de marca: la decidió el artículo.
  if (hecho.causa === CAUSA_DE_MERMA) return false;
  return !esCausaExceptuada(hecho.causa) || !hecho.conSoporte;
}

/**
 * Si el hecho requiere emitir factura (§6.8), según el régimen de IVA de la empresa **a la fecha del hecho** (`null` si
 * no tiene datos fiscales: se asume el general, con aviso). El sistema no decide la exención: guarda causa, soporte y
 * marca, y avisa.
 */
export function reglaDeIva(regimenDeIva: string | null, hecho: HechoDeIva): ResultadoDeIva {
  const avisos = regimenDeIva === null ? [AVISO_SIN_DATOS_FISCALES] : [];
  if (!REGIMENES_DE_IVA_CON_DEBITO.includes(regimenDeIva ?? 'general')) return { requiereFactura: false, avisos };
  const porConfirmar = hecho.tipo === 'merma_normal' && hecho.perecedero;
  return { requiereFactura: exigeFactura(hecho), ...(porConfirmar && { porConfirmar }), avisos };
}

/** Un faltante como lo miran los avisos del ajuste. */
export interface FaltanteDelAjuste {
  causa: string;
  conSoporte: boolean;
}

function avisosDelAjuste(regimenDeIva: string | null, hechos: readonly FaltanteDelAjuste[], avisoDe: AvisoDeFaltante) {
  const avisos = hechos.flatMap((faltante) => {
    const iva = reglaDeIva(regimenDeIva, { tipo: 'faltante', ...faltante });
    const propio = iva.requiereFactura ? avisoDe(faltante.causa) : null;
    return propio ? [...iva.avisos, propio] : iva.avisos;
  });
  return [...new Set(avisos)];
}

type AvisoDeFaltante = (causa: string) => string | null;

/** Los avisos al registrar un ajuste, cada uno una sola vez: aún falta el archivo de todo faltante (§6.8). */
export function avisosAlRegistrar(regimenDeIva: string | null, causas: readonly string[]): string[] {
  const avisos = causas.flatMap((causa) => {
    const iva = reglaDeIva(regimenDeIva, { tipo: 'faltante', causa, conSoporte: false });
    if (!esCausaExceptuada(causa)) return iva.avisos;
    return [...iva.avisos, iva.requiereFactura ? AVISO_DE_SOPORTE_ANTES_DE_APROBAR : AVISO_DE_SOPORTE_SIN_DEBITO];
  });
  return [...new Set(avisos)];
}

/** Los avisos al aprobar, cada uno una sola vez: qué faltantes quedaron marcados y por qué (§6.8). */
export const avisosAlAprobar = (regimenDeIva: string | null, faltantes: readonly FaltanteDelAjuste[]): string[] =>
  avisosDelAjuste(regimenDeIva, faltantes, (causa) =>
    esCausaExceptuada(causa) ? AVISO_APROBADO_SIN_SOPORTE : AVISO_APROBADO_CON_IVA_POR_SU_CAUSA,
  );
