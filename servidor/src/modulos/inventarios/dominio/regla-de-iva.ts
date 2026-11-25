import { CAUSAS_EXCEPTUADAS } from './ajuste.js';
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
  | { tipo: 'sin_iva' };

export interface ResultadoDeIva {
  requiereFactura: boolean;
  avisos: string[];
}

export const AVISO_SIN_DATOS_FISCALES =
  'La empresa no tiene datos fiscales: se asumió el régimen general del IVA para calcular si requiere factura.';

export const AVISO_FALTANTE_SIN_SOPORTE =
  'Sin el acta (o la certificación de la denuncia ratificada) el faltante genera IVA: emita la factura o complete el soporte.';

const esFaltanteExceptuado = (hecho: HechoDeIva): hecho is Extract<HechoDeIva, { tipo: 'faltante' }> =>
  hecho.tipo === 'faltante' && (CAUSAS_EXCEPTUADAS as readonly string[]).includes(hecho.causa);

/** Si el hecho exige factura en un régimen con débito: el faltante sin causa exceptuada o sin soporte, y toda salida especial. */
function exigeFactura(hecho: HechoDeIva): boolean {
  if (hecho.tipo === 'salida_especial') return true;
  if (hecho.tipo === 'sin_iva') return false;
  return !esFaltanteExceptuado(hecho) || !hecho.conSoporte;
}

/**
 * Si el hecho requiere emitir factura (§6.8), según el régimen de IVA de la empresa **a la fecha del hecho** (`null` si
 * no tiene datos fiscales: se asume el general, con aviso). El sistema no decide la exención: guarda causa, soporte y
 * marca, y avisa.
 */
export function reglaDeIva(regimenDeIva: string | null, hecho: HechoDeIva): ResultadoDeIva {
  const avisos = regimenDeIva === null ? [AVISO_SIN_DATOS_FISCALES] : [];
  if (!REGIMENES_DE_IVA_CON_DEBITO.includes(regimenDeIva ?? 'general')) return { requiereFactura: false, avisos };
  if (esFaltanteExceptuado(hecho) && !hecho.conSoporte) avisos.push(AVISO_FALTANTE_SIN_SOPORTE);
  return { requiereFactura: exigeFactura(hecho), avisos };
}
