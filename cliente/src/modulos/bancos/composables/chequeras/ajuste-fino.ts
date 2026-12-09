import {
  ajusteDeChequeraAGuardar,
  capaDeLaPosicion,
  formatoDeLaCuenta,
  type Ajuste,
  type AjustesPorCapa,
  type Capa,
} from '../formatos-de-cheque/capas-del-formato';
import { copiaDelFormato } from '../formatos-de-cheque/ajustes-de-formato';
import { entradasDelFormato, leerCampo, type EntradaDeCampo } from '../formatos-de-cheque/campos-del-formato';
import { aUnDecimal, camposFueraDelPapel } from '../formatos-de-cheque/limites-del-papel';
import { PASO_FINO_MM, PASO_GRANDE_MM } from '../formatos-de-cheque/movimiento-de-campos';
import type { FormatoDeCheque, FormatoDeLaChequeraDetalle } from '../../servicios/tipos-de-formatos-de-cheque';

/**
 * El ajuste fino de una chequera (`docs/modulos/diseno-impresion-de-cheques.md` §13.5): el lote de papel del banco puede
 * venir corrido, así que la chequera solo mueve posiciones (todo el papel o un dato) sobre el formato de la cuenta.
 * Lógica pura: el servidor valida y guarda; esto calcula lo que se manda y avisa antes de enviar.
 */

/** Lo que se edita: la copia del formato resuelto y el formato de la capa de abajo (base + cuenta) para comparar. */
export interface EdicionDelAjusteFino {
  deAbajo: FormatoDeCheque;
  editado: FormatoDeCheque;
}

export const edicionDelAjusteFino = (detalle: FormatoDeLaChequeraDetalle): EdicionDelAjusteFino => ({
  deAbajo: formatoDeLaCuenta(detalle.capas.base, detalle.capas.ajustesDeLaCuenta),
  editado: copiaDelFormato(detalle.resuelto),
});

/** El ajuste fino que se manda: solo posiciones que difieren de la capa de abajo; `{}` si todo coincide. */
export const ajusteAGuardar = ({ deAbajo, editado }: EdicionDelAjusteFino): Ajuste =>
  ajusteDeChequeraAGuardar(deAbajo, editado);

/** El mismo texto para el mismo ajuste, sin importar en qué orden vengan sus llaves. */
const textoEstable = (valor: unknown): string =>
  JSON.stringify(valor, (_llave, interno: unknown) =>
    interno !== null && typeof interno === 'object' && !Array.isArray(interno)
      ? Object.fromEntries(Object.entries(interno).sort(([a], [b]) => a.localeCompare(b)))
      : interno,
  );

/** ¿Lo que el usuario dejó es distinto de lo que ya estaba guardado en la chequera? */
export const ajusteCambio = (edicion: EdicionDelAjusteFino, guardado: Ajuste): boolean =>
  textoEstable(ajusteAGuardar(edicion)) !== textoEstable(guardado);

/** Los datos que se pueden mover: los que existen en el formato (un campo opcional apagado no se enciende aquí). */
export const camposAjustables = (formato: FormatoDeCheque): EntradaDeCampo[] =>
  entradasDelFormato(formato).filter((entrada) => leerCampo(formato, entrada.clave) !== null);

const ORIGEN_DE_CAPA: Record<Capa, string> = {
  base: 'Sale de la base.',
  cuenta: 'Sale del formato de la cuenta.',
  chequera: 'Sale del ajuste de esta chequera.',
};

/** De dónde sale la posición de un dato, en palabras. */
export const origenDelCampo = (clave: string, ajustes: AjustesPorCapa): string =>
  ORIGEN_DE_CAPA[capaDeLaPosicion(clave, ajustes)];

/** Mueve todo lo que se imprime `dxMm` y `dyMm` (negativo: a la izquierda y arriba), a un decimal. */
export function moverElPapel(formato: FormatoDeCheque, mover: { dxMm: number; dyMm: number }): FormatoDeCheque {
  const copia = copiaDelFormato(formato);
  copia.desplazamiento.xMm = aUnDecimal(copia.desplazamiento.xMm + mover.dxMm);
  copia.desplazamiento.yMm = aUnDecimal(copia.desplazamiento.yMm + mover.dyMm);
  return copia;
}

/** Un paso de los botones de la hoja entera: 0,5 mm, o 5 mm con «pasos grandes». */
export const pasoDelAjuste = (grande: boolean): number => (grande ? PASO_GRANDE_MM : PASO_FINO_MM);

const MEDIDAS = ['xMm', 'yMm', 'anchoMm', 'tamanoPt'] as const;

/** Medidas vacías o que no son número: el servidor las rechazaría, así que se frena antes de guardar. */
function medidasInvalidas(formato: FormatoDeCheque): string[] {
  const problemas: string[] = [];
  if (!Number.isFinite(formato.desplazamiento.xMm) || !Number.isFinite(formato.desplazamiento.yMm)) {
    problemas.push('Escriba cuánto se mueve toda la hoja, hacia los lados y hacia abajo (0 si no se mueve).');
  }
  for (const entrada of camposAjustables(formato)) {
    const campo = leerCampo(formato, entrada.clave) as unknown as Record<string, unknown>;
    const mal = MEDIDAS.some((medida) => medida in campo && !Number.isFinite(campo[medida]));
    if (mal) problemas.push(`${entrada.etiqueta}: escriba todas las medidas con números.`);
  }
  return problemas;
}

/** Lo que impide guardar el ajuste (medidas mal escritas) y lo que se sale del papel con él, dicho antes del servidor. */
export function problemasDelAjusteFino(formato: FormatoDeCheque): string[] {
  const invalidas = medidasInvalidas(formato);
  if (invalidas.length > 0) return invalidas;
  return camposFueraDelPapel(formato).map(
    ({ etiqueta, lados }) => `${etiqueta} se sale del papel por ${lados.join(' y ')}. Muévalo hacia adentro.`,
  );
}

/** El resumen del ajuste que ya tiene la chequera. */
export function resumenDelAjuste(ajuste: Ajuste): string {
  const cantidad = Object.keys(ajuste).length;
  if (cantidad === 0) return 'Sin ajuste fino: esta chequera imprime como el formato.';
  return cantidad === 1 ? 'Tiene 1 cambio de posición propio.' : `Tiene ${cantidad} cambios de posición propios.`;
}
