import { topeDeLaEmpresa } from '../tope-de-la-empresa.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { type ConversionAQuetzales } from '../../../dominio/conversion-de-moneda.js';
import { PagoAnteriorAlInicio } from '../../../dominio/errores-de-apertura-de-pagos.js';
import { etiquetaDe } from '../../../dominio/documento-por-pagar.js';
import type { ConversionDelPago } from '../../../dominio/moneda-del-pago.js';
import {
  exigirDiferenciasValidas,
  exigirLineasValidas,
  fechaMinimaDelPago,
  type DiferenciaPedida,
  type LineaPedida,
  type RestanteDelCargo,
} from '../../../dominio/registro-de-pago.js';
import type { TopeDeDiferenciaDelPago } from '../../puertos/puertos-de-pagos.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';
import type { PeticionGuardable } from './peticion-de-pago.js';

/** Lo que el pago entrega a cada cargo y las diferencias de centavos que se saldan, ya en centavos. */
export interface PedidoEnCentavos {
  lineas: LineaPedida[];
  diferencias: DiferenciaPedida[];
}

/**
 * Pasa el dinero de texto a centavos y revisa las líneas.
 * @throws PagoSinDocumentos, DemasiadosDocumentosEnPago, MontoDePagoInvalido, CargoRepetido
 */
export function pedidoEnCentavos(pedido: PeticionGuardable): PedidoEnCentavos {
  const enCentavos = ({ cargoId, monto }: { cargoId: string; monto: string }) => ({
    cargoId,
    montoCentavos: aCentavos(monto),
  });
  const lineas = pedido.aplicaciones.map(enCentavos);
  exigirLineasValidas(lineas);
  return { lineas, diferencias: (pedido.diferencias ?? []).map(enCentavos) };
}

/** La conversión de la moneda de los cargos de un pago a quetzales, con el tipo del pago. */
export const conversionDeLosCargos = ({
  monedaDeLosCargos,
  tipoDeCambio,
}: Pick<ConversionDelPago, 'monedaDeLosCargos' | 'tipoDeCambio'>): ConversionAQuetzales => ({
  moneda: monedaDeLosCargos,
  tipoDeCambio,
});

export const sumaDe = (lineas: readonly LineaRevisada[]): number =>
  lineas.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);

/** La fecha más reciente que el pago no puede preceder: la emisión de sus documentos y, con un saldo inicial, la fecha de inicio. */
export function fechaMinimaDeLasLineas(lineas: readonly LineaRevisada[], fechaDeInicio: string | null): string {
  const hayInicial = lineas.some(({ fila }) => fila.documento.origen === 'saldo_inicial');
  const emisiones = lineas.map(({ fila }) => fila.documento.fechaEmision);
  return fechaMinimaDelPago({ emisiones, fechaDeInicio: hayInicial ? fechaDeInicio : null });
}

/**
 * Nada mueve un saldo inicial antes de la fecha de inicio: para los pagos cuya fecha ya viene dada (la de un cheque de
 * apertura o la de un pago que se reaplica).
 * @throws PagoAnteriorAlInicio
 */
export function exigirFechaDesdeElInicio(
  fecha: string,
  lineas: readonly LineaRevisada[],
  fechaDeInicio: string | null,
): void {
  const hayInicial = lineas.some(({ fila }) => fila.documento.origen === 'saldo_inicial');
  if (hayInicial && fechaDeInicio !== null && fecha < fechaDeInicio) {
    throw new PagoAnteriorAlInicio(fecha, fechaDeInicio);
  }
}

/** Lo que le queda a cada cargo del pago después de pagarlo: contra eso se mide la diferencia que se salda. */
function restantesDeLosCargos(lineas: readonly LineaRevisada[]): Map<string, RestanteDelCargo> {
  return new Map<string, RestanteDelCargo>(
    lineas.map(({ fila, saldoCentavos, montoCentavos }) => [
      fila.documento.id,
      {
        etiqueta: etiquetaDe(fila.documento),
        restanteCentavos: saldoCentavos - montoCentavos,
        moneda: fila.documento.moneda,
      },
    ]),
  );
}

/**
 * Cada diferencia es de un cargo del pago y cabe en lo que queda del cargo y en el tope de la empresa. El tope es en
 * quetzales: en un cargo extranjero se compara su equivalente en quetzales, con el tipo del pago (`conversion`; U-1).
 * @throws DiferenciaFueraDelPago, MontoDePagoInvalido, DiferenciaDePagoSobreElTope, DiferenciaMayorQueElSaldo
 */
export async function exigirDiferenciasDelPago(
  tope: TopeDeDiferenciaDelPago,
  operador: Operador,
  datos: {
    lineas: readonly LineaRevisada[];
    diferencias: readonly DiferenciaPedida[];
    conversion?: ConversionAQuetzales;
  },
): Promise<void> {
  const { lineas, diferencias, conversion } = datos;
  if (diferencias.length === 0) return;
  const restantes = restantesDeLosCargos(lineas);
  exigirDiferenciasValidas(
    diferencias,
    restantes,
    await topeDeLaEmpresa(tope, operador, conversion?.tipoDeCambio ?? '1'),
  );
}
