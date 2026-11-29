import { DatosFiscalesDeCliente, type PropiedadesFiscalesDeCliente } from '../dominio/datos-fiscales-de-cliente.js';
import type { RetencionRecibida } from '../dominio/retenciones/retencion-recibida.js';
import { CLIENTE, CONCEPTO, solicitudDeVenta, type EscenarioDeVentas } from './escenario-de-ventas.soporte.js';

/** Una línea de Q11,200.00 con IVA (base Q10,000.00 e IVA Q1,200.00): lo bastante grande para pasar los mínimos. */
export const LINEA_GRANDE = {
  conceptoDeIngresoId: CONCEPTO,
  tipo: null,
  claseFiscal: null,
  descripcion: null,
  total: '11200.00',
  otrosImpuestos: null,
};

/** El cliente pasa a ser agente de retención del IVA (por omisión, «otro»: el 15 % del IVA). */
export function hacerAgente(e: EscenarioDeVentas, cambios: Partial<PropiedadesFiscalesDeCliente> = {}): void {
  e.datosFiscales.filas.set(
    CLIENTE,
    DatosFiscalesDeCliente.crear({
      agenteDeRetencionIva: 'otro',
      exportaProductosAgropecuarios: false,
      retieneIsr: false,
      retieneIvaAPequenoContribuyente: false,
      ...cambios,
    }),
  );
}

/** Registra una factura grande a un cliente agente, con su retención esperada del 15 % del IVA (Q180.00). */
export async function facturaConRetencion(e: EscenarioDeVentas, cambios = {}) {
  hacerAgente(e);
  const { documento } = await e.registrar.ejecutar(
    e.operador,
    solicitudDeVenta({ lineas: [LINEA_GRANDE], ...cambios }),
  );
  return documento;
}

/** Las retenciones guardadas de un documento, vigentes y anuladas. */
export const retencionesDe = (e: EscenarioDeVentas, documentoId: string): RetencionRecibida[] =>
  e.retenciones.todas().filter((retencion) => retencion.documentoId === documentoId);

/** La única retención de un documento. */
export function unicaRetencionDe(e: EscenarioDeVentas, documentoId: string): RetencionRecibida {
  const [unica, ...otras] = retencionesDe(e, documentoId);
  if (!unica || otras.length > 0) throw new Error('Se esperaba una sola retención.');
  return unica;
}

/** Una nota de crédito por `total` sobre la factura. */
export const notaDeCredito = (facturaId: string, total: string, numero = '1') =>
  solicitudDeVenta({
    tipo: 'nota_de_credito',
    documentoAfectadoId: facturaId,
    serie: 'N',
    numero,
    fechaEmision: '2026-03-20',
    lineas: [{ ...LINEA_GRANDE, total }],
  });
