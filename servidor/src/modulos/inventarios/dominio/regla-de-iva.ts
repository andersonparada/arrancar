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

/** Sale al registrar: el ajuste todavía espera su aprobación y el soporte se puede completar. */
export const AVISO_DE_SOPORTE_ANTES_DE_APROBAR =
  'Antes de aprobar, un faltante por vencimiento, caso fortuito o robo necesita el número y el archivo del acta o, en un robo, de la certificación de la denuncia ratificada. Si falta uno, quedará marcado «Requiere factura».';

/** Sale al aprobar un faltante exceptuado sin soporte: completarlo después ya no quita la marca. */
export const AVISO_APROBADO_SIN_SOPORTE =
  'Hay faltantes por vencimiento, caso fortuito o robo aprobados sin soporte: quedaron marcados «Requiere factura». Emita su factura; completar el soporte después no quita la marca. Si el acta o la denuncia ratificada está en trámite, consulte a su contador antes de facturar y de declarar el IVA de ese mes.';

/** Sale al aprobar un faltante sin causa que lo exceptúe. */
export const AVISO_APROBADO_CON_IVA_POR_SU_CAUSA =
  'Hay faltantes que llevan IVA por su causa: quedaron marcados «Requiere factura». Emita la factura, con base no menor que su costo.';

const esCausaExceptuada = (causa: string): boolean => (CAUSAS_EXCEPTUADAS as readonly string[]).includes(causa);

/** Si el hecho exige factura en un régimen con débito: el faltante sin causa exceptuada o sin soporte, y toda salida especial. */
function exigeFactura(hecho: HechoDeIva): boolean {
  if (hecho.tipo === 'salida_especial') return true;
  if (hecho.tipo === 'sin_iva') return false;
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
  return { requiereFactura: exigeFactura(hecho), avisos };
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
export const avisosAlRegistrar = (regimenDeIva: string | null, causas: readonly string[]): string[] =>
  avisosDelAjuste(
    regimenDeIva,
    causas.map((causa) => ({ causa, conSoporte: false })),
    (causa) => (esCausaExceptuada(causa) ? AVISO_DE_SOPORTE_ANTES_DE_APROBAR : null),
  );

/** Los avisos al aprobar, cada uno una sola vez: qué faltantes quedaron marcados y por qué (§6.8). */
export const avisosAlAprobar = (regimenDeIva: string | null, faltantes: readonly FaltanteDelAjuste[]): string[] =>
  avisosDelAjuste(regimenDeIva, faltantes, (causa) =>
    esCausaExceptuada(causa) ? AVISO_APROBADO_SIN_SOPORTE : AVISO_APROBADO_CON_IVA_POR_SU_CAUSA,
  );
