import type { DescuentoDeCalculo } from '../entrada.js';
import type { AvisoDeRecibo, LineaCalculada } from '../salida.js';
import type { DatosDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';

/** El recibo de una relación anterior de la misma persona en la misma planilla de finiquito. */
export interface ReciboAnterior {
  fechaDeFin: string;
  lineas: readonly LineaCalculada[];
}

const mesDe = (fecha: string): string => fecha.slice(0, 7);

const tomadoEn = (recibos: readonly ReciboAnterior[], descuentoId: string): number =>
  recibos
    .flatMap(({ lineas }) => lineas)
    .filter((linea) => linea.descuentoProgramadoId === descuentoId)
    .reduce((suma, linea) => suma + linea.monto, 0);

const sinPasarDeCero = (monto: number | null, tomado: number): number | null =>
  monto === null ? null : Math.max(0, monto - tomado);

/** De un finiquito, un embargo solo suma a la cuota del mes con `lo_que_falta_del_mes`; lo que no es embargo, siempre. */
const cuentaEnLaCuotaDelMes = ({ enLaLiquidacion }: DescuentoDeCalculo): boolean =>
  enLaLiquidacion === null || enLaLiquidacion === 'lo_que_falta_del_mes';

/** El descuento como lo ve el recibo siguiente: con lo que ya tomaron los anteriores (PL-8f, §23.5). */
function loQueQueda(
  descuento: DescuentoDeCalculo,
  anteriores: readonly ReciboAnterior[],
  fechaDeFin: string,
): DescuentoDeCalculo {
  const delMismoMes = anteriores.filter((recibo) => mesDe(recibo.fechaDeFin) === mesDe(fechaDeFin));
  const tomado = tomadoEn(anteriores, descuento.id);
  const delMes = cuentaEnLaCuotaDelMes(descuento) ? tomadoEn(delMismoMes, descuento.id) : 0;
  return {
    ...descuento,
    saldo: sinPasarDeCero(descuento.saldo, tomado),
    descontadoEnElMes: descuento.descontadoEnElMes + delMes,
    montoEnLaLiquidacion: sinPasarDeCero(descuento.montoEnLaLiquidacion, tomado),
  };
}

/**
 * Los datos de un recibo cuando la persona tiene otro anterior en la misma planilla: el saldo es uno solo, la cuota del mes
 * de `lo_que_falta_del_mes` se comparte entre fechas de fin del mismo mes y el monto ordenado se retiene una sola vez por persona. Los porcentajes,
 * los límites legales y el piso se miden en cada recibo sobre su propia base.
 */
export function descontandoLoAnterior(
  datos: DatosDeDescuentosDelFiniquito,
  anteriores: readonly ReciboAnterior[],
): DatosDeDescuentosDelFiniquito {
  if (anteriores.length === 0) return datos;
  const queda = (descuento: DescuentoDeCalculo) => loQueQueda(descuento, anteriores, datos.fechaDeFin);
  const ordenes = datos.ordenesDeEmbargo?.map(({ descuento, pediria, ...dudas }) => ({
    ...dudas,
    descuento: queda(descuento),
    pediria: pediria === null ? null : queda(pediria),
  }));
  return { ...datos, descuentos: datos.descuentos.map(queda), ...(ordenes ? { ordenesDeEmbargo: ordenes } : {}) };
}

/**
 * El aviso de un saldo sin cubrir sale una sola vez por persona, en su último recibo: aquí se quita el de los descuentos que
 * un recibo posterior de la misma planilla todavía mide.
 */
export function sinSaldosQueSiguen(
  avisos: readonly AvisoDeRecibo[],
  posteriores: readonly (DatosDeDescuentosDelFiniquito | undefined)[],
): AvisoDeRecibo[] {
  const siguen = new Set(posteriores.flatMap((datos) => datos?.descuentos.map(({ id }) => id) ?? []));
  return avisos.filter(
    ({ codigo, detalle }) => codigo !== 'saldo_de_deuda_sin_cubrir' || detalle === null || !siguen.has(detalle),
  );
}
