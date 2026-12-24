import { esDelParDeCondonacion } from '../bases.js';
import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import type { LineaCalculada } from '../salida.js';
import { esEmbargo } from '../../datos-de-descuento.js';
import { pisoDelFiniquito } from './piso-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';

/** El par de la condonación no es una novedad de descuento: ni se recorta ni entra en la prelación (E3). */
export const esNovedadDeDescuento = (linea: LineaCalculada): boolean =>
  linea.tipo === 'descuento' && linea.origen === 'novedad' && !esDelParDeCondonacion(linea);

/** Las líneas programadas que alguien ajustó a mano: se respetan y cuentan en los topes. */
export const esAjustada = (linea: LineaCalculada): boolean =>
  linea.origen === 'ajuste_manual' && linea.descuentoProgramadoId !== null;

/** Lo de ley (IGSS e ISR) y todo lo que no es un descuento programado calculado, que se vuelve a medir cada vez. */
export const esDeLey = (linea: LineaCalculada): boolean =>
  linea.tipo === 'descuento' &&
  !esNovedadDeDescuento(linea) &&
  !esDelParDeCondonacion(linea) &&
  linea.descuentoProgramadoId === null;

export const esEmbargoDe = (linea: LineaCalculada, datos: DatosDeDescuentosDelFiniquito): boolean =>
  datos.descuentos.some(({ id, clase }) => id === linea.descuentoProgramadoId && esEmbargo(clase));

const esAnticipoDe = (linea: LineaCalculada, datos: DatosDeDescuentosDelFiniquito): boolean =>
  datos.descuentos.some(({ id, clase }) => id === linea.descuentoProgramadoId && clase === 'anticipo');

/** Una línea ajustada a mano de un descuento de capacidad limitada: todo menos el anticipo y los embargos (CT arts. 96 y 99). */
export const esLimitadaAjustada = (linea: LineaCalculada, datos: DatosDeDescuentosDelFiniquito): boolean =>
  esAjustada(linea) && !esEmbargoDe(linea, datos) && !esAnticipoDe(linea, datos);

/** Un anticipo ajustado a mano: toma de las fuentes del anticipo con su monto exacto, reducido a lo disponible. */
export const esAnticipoAjustado = (linea: LineaCalculada, datos: DatosDeDescuentosDelFiniquito): boolean =>
  esAjustada(linea) && esAnticipoDe(linea, datos);

/** El contexto con que se miden las órdenes en el finiquito: sin tramos ni días y con el piso de las vacaciones. */
export function contextoDelFiniquito(
  datos: DatosDeDescuentosDelFiniquito,
  lineas: readonly LineaCalculada[],
): ContextoDeEmbargos {
  return {
    entrada: {
      periodo: { desde: datos.fechaDeFin, hasta: datos.fechaDelCalculo ?? datos.fechaDeFin },
      complementaria: false,
      minimoDiario: datos.minimoDiario,
      descuentos: datos.descuentos,
      ...(datos.ordenesDeEmbargo ? { ordenesDeEmbargo: datos.ordenesDeEmbargo } : {}),
      parametros: datos.parametros,
      configuracion: { embargos: datos.reglas },
    },
    conceptoPorId: datos.conceptoPorId,
    pisoFijo: pisoDelFiniquito(lineas, datos).monto,
    enLaLiquidacion: true,
  };
}

/** El porcentaje de los voluntarios: el que pide la empresa, sin pasar del embargo común (CT art. 96). */
export function porcentajeDeVoluntarios({ politica, parametros }: DatosDeDescuentosDelFiniquito) {
  const tope = parametros.embargoComunMaxPct;
  const pedido = politica.limiteDeVoluntariosPct;
  if (pedido === null) return { porcentaje: tope, sobreElTope: false };
  return Number(pedido) > Number(tope)
    ? { porcentaje: tope, sobreElTope: true }
    : { porcentaje: pedido, sobreElTope: false };
}
