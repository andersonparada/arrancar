import { esFechaValida } from './aperturas-del-inicio';
import { partidaNueva, type PartidaEnFormulario } from './edicion-de-partida';

/** La dirección que abre una partida de apertura con su tipo y su fecha puestos. */
export const rutaDeLaPartidaDeApertura = (fecha: string) => ({
  name: 'contabilidad.partidas.nueva',
  query: { tipo: 'apertura', fecha },
});

/**
 * La partida nueva; si la dirección pide la de apertura, con ese tipo y la fecha de inicio; si pide el ajuste de un 31
 * de diciembre (el impuesto del año), en el período de cierre del ejercicio.
 */
export function partidaDesdeLaDireccion(hoy: string, consulta: Record<string, unknown>): PartidaEnFormulario {
  const partida = partidaNueva(hoy);
  const { tipo } = consulta;
  if (tipo !== 'apertura' && tipo !== 'ajuste') return partida;
  const fecha = typeof consulta.fecha === 'string' && esFechaValida(consulta.fecha) ? consulta.fecha : partida.fecha;
  return { ...partida, tipo, fecha, periodo13: tipo === 'ajuste' && fecha.endsWith('-12-31') };
}
