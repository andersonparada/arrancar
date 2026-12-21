import { esNaturalezaDeEmbargo } from '../../dominio/naturalezas.js';
import type { ReciboImprimible } from '../dto/impresion.dto.js';
import { recibosParaQuienMira } from '../dto/rotulo-de-embargos.js';

/** Las reglas de la versión 2: sin detalle, el rótulo genérico; con él, el juzgado y el expediente en el nombre de la línea. */
function conLasReglasDeLaV2(recibo: ReciboImprimible, conDetalle: boolean): ReciboImprimible {
  if (!conDetalle) {
    const [generico] = recibosParaQuienMira([recibo], false);
    return {
      ...recibo,
      ...generico,
      lineas: (generico?.lineas ?? []).map((l) => ({ ...l, expedienteDelEmbargo: null })),
    };
  }
  return {
    ...recibo,
    lineas: recibo.lineas.map((linea) =>
      esNaturalezaDeEmbargo(linea.naturaleza) && linea.expedienteDelEmbargo
        ? { ...linea, nombreDelConcepto: `${linea.nombreDelConcepto} (${linea.expedienteDelEmbargo})` }
        : linea,
    ),
  };
}

/**
 * Los recibos como los ve quien pide la constancia (§37.10, decisión 5 del 2026-12-21): con `planilla.embargos.ver` y el
 * rótulo `concepto`, cada embargo lleva el juzgado y el expediente de su orden; sin ellos sale «Embargo judicial» y el
 * monto, como en la boleta (CT art. 102). Esas reglas rigen solo desde la versión 2 del texto: una constancia emitida con
 * la versión 1 se reimprime exactamente como se emitió. Sin emisión (un proyecto) rige la versión vigente.
 */
export function recibosDeLaConstancia(
  recibos: ReciboImprimible[],
  opciones: { conDetalle: boolean; emisiones?: Readonly<Record<string, { version: number }>> },
): ReciboImprimible[] {
  return recibos.map((recibo) =>
    opciones.emisiones?.[recibo.id]?.version === 1 ? recibo : conLasReglasDeLaV2(recibo, opciones.conDetalle),
  );
}
