import { repartirMonto } from './costeo/reparto.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import {
  MAXIMO_DE_RENGLONES,
  SIN_DESTINO,
  textoObligatorio,
  textoOpcional,
  type PlanDeDocumento,
  type RenglonDePlan,
} from './plan-de-documento.js';
import type { EntradaParaRepartir } from './rebaja.js';

/** Un ajuste del costo de entradas de producción que pide el módulo que las produjo (el cierre de un ciclo). */
export interface AjusteDeCostoDeOrigenEscrito {
  fecha: string;
  modulo: string;
  documentoDeOrigenId: string;
  /** Centavos con signo: positivo sube el costo (costo adicional), negativo lo baja (rebaja de costo). */
  montoCentavos: bigint;
  observaciones: string | null;
  entradas: readonly EntradaParaRepartir[];
}

/** Monto distinto de cero, entradas sin repetir y una fecha que no sea anterior a ninguna de ellas. */
function exigirAjustable({ montoCentavos, entradas, fecha }: AjusteDeCostoDeOrigenEscrito): void {
  if (montoCentavos === 0n) throw new DocumentoInvalido('El monto del ajuste no puede ser cero.');
  if (entradas.length === 0) throw new DocumentoInvalido('Elija al menos una entrada de producción.');
  if (entradas.length > MAXIMO_DE_RENGLONES)
    throw new DocumentoInvalido(`Un ajuste se reparte hasta entre ${MAXIMO_DE_RENGLONES} entradas.`);
  if (new Set(entradas.map((e) => e.movimientoId)).size !== entradas.length)
    throw new DocumentoInvalido('Una entrada no puede repetirse en el reparto.');
  if (entradas.some((e) => e.fecha > fecha))
    throw new DocumentoInvalido('La fecha del ajuste no puede ser anterior a la de las entradas que lo reciben.');
}

function renglonDeAjuste(entrada: EntradaParaRepartir, parte: bigint): RenglonDePlan {
  return {
    articuloId: entrada.articuloId,
    loteId: null,
    cantidad: 0n,
    cantidadEscrita: null,
    unidadEscritaId: null,
    costoTotal: 0n,
    movimientoDeOrigenId: entrada.movimientoId,
    reparto: { base: 'valor', parte },
  };
}

/**
 * El documento de solo valor de un ajuste de costo con origen (§4.1 de Cultivos): el monto se reparte entre las entradas
 * por su valor (el último renglón absorbe el redondeo) y el motor de §7.5 decide cuánto absorbe la existencia y cuánto va
 * a resultados. Es un `costo_adicional` si el monto es positivo y una `rebaja_de_costo` si es negativo; ambos quedan
 * ligados a su origen.
 * @throws DocumentoInvalido si el monto es cero, no hay entradas, se repiten o la fecha es anterior a alguna.
 * @throws RepartoInvalido si el valor de las entradas suma cero.
 */
export function planDeAjusteDeCostoDeOrigen(ajuste: AjusteDeCostoDeOrigenEscrito): PlanDeDocumento {
  exigirAjustable(ajuste);
  const partes = repartirMonto(
    ajuste.montoCentavos,
    ajuste.entradas.map((e) => ({ entradaId: e.movimientoId, base: e.costoTotal })),
  );
  return {
    clase: ajuste.montoCentavos > 0n ? 'costo_adicional' : 'rebaja_de_costo',
    fecha: ajuste.fecha,
    bodegaId: null,
    ...SIN_DESTINO,
    moduloDeOrigen: textoObligatorio(ajuste.modulo, 'Módulo de origen', 60),
    documentoDeOrigenId: ajuste.documentoDeOrigenId,
    observaciones: textoOpcional(ajuste.observaciones, 'Observaciones', 500),
    renglones: ajuste.entradas
      .filter((entrada) => partes.get(entrada.movimientoId) !== 0n)
      .map((entrada) => renglonDeAjuste(entrada, partes.get(entrada.movimientoId)!)),
    avisos: [],
  };
}
