import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { EdicionDeCobro, ResumenDelCobro } from './edicion-de-cobro';

/** Lo que el resumen necesita saber además de lo escrito: el nombre del cliente y de la cuenta, y cuántas facturas. */
export interface ContextoDelResumenDeCobro {
  cliente: string;
  cuenta: string | null;
  facturas: number;
  retenciones: number;
  /** Lo que se perdona como diferencia menor. */
  diferencias?: { monto: string }[];
}

const enCentavos = (centavos: number): string => formatearMonto(centavosATexto(centavos));
const plural = (cantidad: number, uno: string, varios: string): string =>
  `${cantidad} ${cantidad === 1 ? uno : varios}`;

function lineaDelDinero(edicion: EdicionDeCobro, resumen: ResumenDelCobro, cuenta: string | null): string {
  if (edicion.forma === 'solo_retenciones') return 'No entra dinero: solo se descuentan retenciones.';
  const medio = edicion.medio ? NOMBRES_DE_MEDIO[edicion.medio].toLowerCase() : 'dinero';
  const donde = edicion.forma === 'deposito' && cuenta ? ` en ${cuenta}` : '';
  return `Se recibieron ${enCentavos(resumen.recibidoCentavos)} (${medio}). ${NOMBRES_DE_FORMA[edicion.forma]}${donde}.`;
}

/**
 * El resumen que se muestra antes de registrar: quién pagó, cuánto, a qué facturas va y qué queda a favor. El servidor
 * dice la última palabra; esto solo deja que el usuario vea lo que está por hacer.
 */
export function resumenDeConfirmacion(
  edicion: EdicionDeCobro,
  resumen: ResumenDelCobro,
  contexto: ContextoDelResumenDeCobro,
): string {
  const lineas = [`Cliente: ${contexto.cliente}.`, lineaDelDinero(edicion, resumen, contexto.cuenta)];
  if (contexto.facturas > 0) {
    lineas.push(
      `Se aplican ${enCentavos(resumen.aplicadoCentavos)} a ${plural(contexto.facturas, 'factura', 'facturas')}.`,
    );
  }
  if (contexto.retenciones > 0) {
    lineas.push(
      `Retenciones: ${plural(contexto.retenciones, 'retención', 'retenciones')} por ${enCentavos(resumen.retenidoCentavos)}. No son dinero: rebajan lo que el cliente debe.`,
    );
  }
  const perdonado = (contexto.diferencias ?? []).reduce((suma, { monto }) => suma + (aCentavos(monto) ?? 0), 0);
  if (perdonado > 0) lineas.push(`Se perdonan ${enCentavos(perdonado)} como diferencia menor.`);
  if (resumen.esAnticipo) lineas.push('Es un anticipo: no cubre ninguna factura.');
  else if (resumen.aFavorCentavos > 0) lineas.push(`Quedan ${enCentavos(resumen.aFavorCentavos)} a favor del cliente.`);
  lineas.push('Se genera un recibo que puede imprimir.');
  return lineas.join('\n');
}
