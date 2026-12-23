import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { nombreDelMes } from '../fechas-del-libro.js';

const conMiles = (centavos: number): string => deCentavos(centavos).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** El aviso al declarar un mes, con la regla del mes de la factura: sin la constancia, esas retenciones no se restan. */
export function avisoDeConstanciasPorPedir(
  periodo: string,
  { documentos, montoCentavos }: { documentos: number; montoCentavos: number },
): string {
  const retenidos = `(Q${conMiles(montoCentavos)} retenidos)`;
  return documentos === 1
    ? `Falta la constancia de 1 factura de ${nombreDelMes(periodo)} ${retenidos}. Pídala antes de declarar: sin la constancia no se resta.`
    : `Faltan las constancias de ${documentos} facturas de ${nombreDelMes(periodo)} ${retenidos}. Pídalas antes de declarar: sin la constancia no se restan.`;
}
