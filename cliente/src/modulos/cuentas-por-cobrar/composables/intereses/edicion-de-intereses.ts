/** La lógica de las pantallas del interés por mora que no necesita Vue: textos, revisiones y repartos. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  DocumentoSugerido,
  EstadoDeIntereses,
  InteresDeCargo,
  PactoSolicitado,
} from '../../servicios/tipos-de-intereses';

/** La versión de este aviso que se acepta al encender; el servidor exige la misma. */
export const VERSION_DEL_AVISO = '2026-12-28';

export const AVISO_DE_ENCENDIDO =
  'Cobrar interés por mora exige un acuerdo firmado con cada cliente. Un interés desproporcionado puede ser reducido ' +
  'por un juez, sancionado por la DIACO o perseguido como usura, que es delito. No se puede cobrar interés sobre ' +
  'interés. Por ahora Arrancar solo admite clientes que compran para revender o para producir, no consumidores ' +
  'finales. Arrancar calcula; no aprueba su contrato ni sustituye a su abogado.';

export const CLAUSULAS_DEL_PACTO =
  'El documento firmado debe decir: las partes, la tasa mensual y anual, que se calcula sobre el capital vencido, que ' +
  'la mora corre desde el día siguiente al vencimiento sin necesidad de requerimiento, cómo se calcula (capital por ' +
  'tasa por días entre 365), que no genera interés sobre interés y la fecha.';

const NOMBRES_DEL_DOCUMENTO: Record<DocumentoSugerido, string> = {
  nota_de_debito: 'nota de débito sobre esa factura',
  factura: 'factura nueva por «Intereses por mora» que cite la original',
  factura_pequeno_contribuyente: 'factura de pequeño contribuyente',
  comprobante: 'venta al crédito por «Intereses por mora»',
};

export const textoDelSugerido = (sugerido: DocumentoSugerido): string => NOMBRES_DEL_DOCUMENTO[sugerido];

export const AVISO_SIN_FACTURA = 'Cobrar el interés sin factura no lo libera de IVA ni de ISR.';

/**
 * Lo calculado y qué se hizo con ello. Lo documentado no es dinero cobrado (el documento puede seguir sin pagarse), y el
 * IVA que manda el servidor es el de lo que falta documentar: va junto a esa cifra.
 */
export function textoDeLoLiquidado({ interes, documentado, condonado, pendiente, iva }: InteresDeCargo): string {
  const conDocumento =
    Number(documentado) > 0
      ? `${formatearMonto(documentado)} (si ya lo pagó, se ve en la cartera)`
      : formatearMonto(documentado);
  const impuesto = Number(iva) > 0 ? ` (IVA incluido ${formatearMonto(iva)})` : '';
  return (
    `Interés calculado ${formatearMonto(interes)}: en documento ${conDocumento}, condonado ` +
    `${formatearMonto(condonado)}, por documentar ${formatearMonto(pendiente)}${impuesto}.`
  );
}

const dosDecimales = (valor: number): string => valor.toFixed(2);

/** «1.50 % mensual (18.00 % anual)», como pide el pacto. */
export const textoDeLaTasa = (anual: number): string =>
  `${dosDecimales(anual / 12)} % mensual (${dosDecimales(anual)} % anual)`;

export type AvisoDeTasa = { tono: 'bloqueo' | 'aviso'; texto: string } | null;

/** Lo que se dice de la tasa escrita; el servidor la vuelve a revisar. */
export function avisoDeTasa(tasa: number | null, referencia: EstadoDeIntereses['referencia']): AvisoDeTasa {
  if (!tasa || !referencia) return null;
  if (tasa > referencia.maxima) {
    return {
      tono: 'bloqueo',
      texto:
        `Esta tasa pasa de ${dosDecimales(referencia.maxima)} % anual. Arrancar no permite cobrarla por el riesgo de ` +
        'usura. Es un límite del sistema, no una tasa máxima fijada por la ley.',
    };
  }
  if (tasa <= referencia.promedio) return null;
  return {
    tono: 'aviso',
    texto:
      `El promedio de los bancos es de ${dosDecimales(referencia.promedio)} % anual (${referencia.fuente}, ` +
      `${formatearFecha(referencia.fecha)}). Un juez podría reducir esta tasa: escriba el motivo.`,
  };
}

type PactoPorRevisar = Omit<PactoSolicitado, 'tasaAnual' | 'clienteId'> & { tasaAnual: number | null };

function problemaDeLaTasa(pacto: PactoPorRevisar, referencia: EstadoDeIntereses['referencia']): string | null {
  if (!pacto.tasaAnual || pacto.tasaAnual <= 0) return 'Escriba la tasa anual.';
  const aviso = avisoDeTasa(pacto.tasaAnual, referencia);
  if (aviso?.tono === 'bloqueo') return aviso.texto;
  return aviso && !pacto.motivoDeLaTasa?.trim() ? 'Escriba el motivo de la tasa.' : null;
}

function problemaDeLosDatos(pacto: PactoPorRevisar): string | null {
  if (!pacto.desde) return 'Indique la fecha del documento firmado.';
  if (pacto.justificacionDelUso.trim().length < 5) return 'Explique qué revende o produce el cliente.';
  if (!pacto.archivoId) return 'Adjunte el pacto firmado.';
  return pacto.entregoCopia ? null : 'Marque que entregó al cliente su copia firmada.';
}

/** Qué falta en el pacto antes de enviarlo; `null` si está completo. */
export const problemaDelPacto = (pacto: PactoPorRevisar, referencia: EstadoDeIntereses['referencia']): string | null =>
  problemaDeLaTasa(pacto, referencia) ?? problemaDeLosDatos(pacto);

/**
 * Reparte el total del documento entre los cargos con interés pendiente, en el orden en que vienen (el más viejo
 * primero). Devuelve solo los que reciben algo.
 */
export function repartirElDocumento(cargos: InteresDeCargo[], total: string): Record<string, string> {
  let resto = aCentavos(total) ?? 0;
  const reparto: Record<string, string> = {};
  for (const cargo of cargos) {
    const parte = Math.min(resto, aCentavos(cargo.pendiente) ?? 0);
    if (parte <= 0) continue;
    reparto[cargo.cargoId] = centavosATexto(parte);
    resto -= parte;
  }
  return reparto;
}

/** Lo que impide cobrar el documento con esos importes; `null` si cuadran. */
export function problemaDelReparto(importes: Record<string, string>, total: string): string | null {
  const suma = Object.values(importes).reduce((acumulado, texto) => acumulado + (aCentavos(texto) ?? 0), 0);
  if (suma === (aCentavos(total) ?? 0)) return null;
  return `Los importes suman ${formatearMonto(centavosATexto(suma))} y el documento es de ${formatearMonto(total)}.`;
}

/**
 * El orden en que se propone repartir un pago (Código Civil, arts. 1404 a 1407): primero los documentos de interés y
 * después lo vencido con mayor tasa. Lo que no está aquí va al final, la más vieja primero.
 */
export function prioridadesDelPago(cargos: InteresDeCargo[], documentosDeInteres: string[]): Record<string, number> {
  const porTasa = cargos.map((cargo) => [cargo.cargoId, cargo.tasaAnual] as const);
  const primero = documentosDeInteres.map((id) => [id, Number.MAX_SAFE_INTEGER] as const);
  return Object.fromEntries([...porTasa, ...primero]);
}

/** Con algo que pagar antes que lo más viejo (interés por mora), el reparto no es «desde la más vieja». */
export const hayInteresPrimero = (prioridades: Record<string, number>): boolean => Object.keys(prioridades).length > 0;
