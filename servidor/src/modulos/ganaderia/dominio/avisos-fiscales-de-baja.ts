import type { SoporteDeBaja } from './soporte-de-baja.js';
import type { TipoDeBaja } from './tipos-de-salida.js';

/** Un aviso fiscal de una baja: informa, nunca bloquea (Ganadería no calcula impuestos). */
export interface AvisoFiscalDeBaja {
  codigo:
    | 'perdida_sin_soporte'
    | 'iva_por_faltante'
    | 'extravio_gravado'
    | 'consumo_gravado'
    | 'donacion_gravada'
    | 'donacion_no_deducible';
  mensaje: string;
}

interface DatosDelAviso {
  tipo: TipoDeBaja;
  soporte: SoporteDeBaja;
  /** Si la empresa está en el régimen general de IVA ese día (Libro de compras lo responde; apagado: falso). */
  regimenGeneral: boolean;
}

const MENSAJES = {
  perdida_sin_soporte:
    'Sin el soporte que pide la ley (acta notarial o certificación de la denuncia), la pérdida puede no ser deducible del ISR.',
  iva_por_faltante:
    'En el régimen general, la pérdida sin soporte puede causar IVA por faltante (Ley del IVA, art. 3 num. 7).',
  extravio_gravado:
    'El extravío no es caso fortuito ni delito: puede estar gravado con IVA por faltante. Soporte: acta notarial de lo ocurrido (aun así es dudoso).',
  muerte_sin_respaldo:
    'La baja quedó anotada. Guarde lo que tenga de respaldo (fotos, nota del veterinario, acta notarial) y avise a su contador: sin respaldo, esta pérdida puede pagar impuesto.',
  consumo_gravado: 'Retiro para uso del dueño, socios o empleados: gravado con IVA (Ley del IVA, art. 3 num. 6).',
  donacion_gravada:
    'La donación puede estar gravada con IVA (Ley del IVA, art. 3 num. 9); hay una exención entre parientes cercanos (Decreto 6-2026, por confirmar).',
  donacion_no_deducible: 'En el ISR la donación no es deducible, salvo a entidades calificadas.',
} as const;

const aviso = (codigo: AvisoFiscalDeBaja['codigo']): AvisoFiscalDeBaja => ({ codigo, mensaje: MENSAJES[codigo] });

/**
 * La muerte se dice en palabras de la finca y en un solo aviso, sin citar la ley (eso va en el reporte del contador). El
 * código sigue diciendo si hay posible IVA por faltante, que es con lo que el reporte marca la baja.
 */
function avisosDeMuerte({ soporte, regimenGeneral }: DatosDelAviso): AvisoFiscalDeBaja[] {
  if (soporte === 'suficiente') return [];
  const codigo = regimenGeneral ? 'iva_por_faltante' : 'perdida_sin_soporte';
  return [{ codigo, mensaje: MENSAJES.muerte_sin_respaldo }];
}

/** Robo sin el soporte suficiente: el de deducibilidad siempre; el del IVA, solo en el régimen general. */
function avisosDePerdida({ soporte, regimenGeneral }: DatosDelAviso): AvisoFiscalDeBaja[] {
  if (soporte === 'suficiente') return [];
  return regimenGeneral ? [aviso('perdida_sin_soporte'), aviso('iva_por_faltante')] : [aviso('perdida_sin_soporte')];
}

/** Lo que avisa cada tipo de baja; los que no están (venta, devolución) no avisan. */
const AVISOS_POR_TIPO: Partial<Record<TipoDeBaja, (datos: DatosDelAviso) => AvisoFiscalDeBaja[]>> = {
  muerte: avisosDeMuerte,
  robo: avisosDePerdida,
  extravio: ({ regimenGeneral }) => (regimenGeneral ? [aviso('extravio_gravado')] : []),
  consumo_interno: ({ regimenGeneral }) => (regimenGeneral ? [aviso('consumo_gravado')] : []),
  donacion: ({ regimenGeneral }) =>
    regimenGeneral ? [aviso('donacion_gravada'), aviso('donacion_no_deducible')] : [aviso('donacion_no_deducible')],
};

/** Los avisos fiscales de una baja. Los de IVA solo salen si la empresa estaba en el régimen general ese día. */
export function avisosFiscalesDeBaja(datos: DatosDelAviso): AvisoFiscalDeBaja[] {
  return AVISOS_POR_TIPO[datos.tipo]?.(datos) ?? [];
}

/**
 * El aviso de la compra sin línea del libro, en cualquier régimen y sin tasas: si procede una factura especial lo dice el
 * contador (Ley del IVA, art. 52).
 */
export function avisoDeFacturaEspecial({ conLineaDelLibro }: { conLineaDelLibro: boolean }): string | null {
  if (conLineaDelLibro) return null;
  return 'La compra no tiene factura ligada. Pídala al vendedor; si no puede darla, pregunte a su contador si procede una factura especial (Ley del IVA, art. 52).';
}
