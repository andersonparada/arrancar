import { esFechaValida } from './aperturas-del-inicio';
import { partidaNueva, type PartidaEnFormulario } from './edicion-de-partida';

/** La dirección que abre una partida de apertura con su tipo y su fecha puestos. */
export const rutaDeLaPartidaDeApertura = (fecha: string) => ({
  name: 'contabilidad.partidas.nueva',
  query: { tipo: 'apertura', fecha },
});

/** La partida nueva; si la dirección pide la de apertura, con ese tipo y la fecha de inicio. */
export function partidaDesdeLaDireccion(hoy: string, consulta: Record<string, unknown>): PartidaEnFormulario {
  const partida = partidaNueva(hoy);
  if (consulta.tipo !== 'apertura') return partida;
  const fecha = typeof consulta.fecha === 'string' && esFechaValida(consulta.fecha) ? consulta.fecha : partida.fecha;
  return { ...partida, tipo: 'apertura', fecha };
}
