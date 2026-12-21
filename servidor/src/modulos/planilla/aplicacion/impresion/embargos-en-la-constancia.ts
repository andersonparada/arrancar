import { esNaturalezaDeEmbargo } from '../../dominio/naturalezas.js';
import type { ReciboImprimible } from '../dto/impresion.dto.js';
import { recibosParaQuienMira } from '../dto/rotulo-de-embargos.js';

/**
 * Los recibos como los ve quien pide la constancia (§37.10, decisión 5 del 2026-12-21): con `planilla.embargos.ver` y el
 * rótulo `concepto`, cada embargo lleva el juzgado y el expediente de su orden; sin ellos sale «Embargo judicial» y el
 * monto, como en la boleta (CT art. 102).
 */
export function recibosDeLaConstancia(recibos: ReciboImprimible[], conDetalle: boolean): ReciboImprimible[] {
  if (!conDetalle) {
    const genericos = recibosParaQuienMira(recibos, false);
    return genericos.map((recibo) => ({
      ...recibo,
      lineas: recibo.lineas.map((linea) => ({ ...linea, expedienteDelEmbargo: null })),
    }));
  }
  return recibos.map((recibo) => ({
    ...recibo,
    lineas: recibo.lineas.map((linea) =>
      esNaturalezaDeEmbargo(linea.naturaleza) && linea.expedienteDelEmbargo
        ? { ...linea, nombreDelConcepto: `${linea.nombreDelConcepto} (${linea.expedienteDelEmbargo})` }
        : linea,
    ),
  }));
}
