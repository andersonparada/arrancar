import type { Descuento } from '../../servicios/descuentos.tipos';
import type { FormaDeTerminar, ResolucionDeLaOrden, ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import { tituloDeResolucion } from './edicion-de-resolucion';

export const RETENIDO_POR_OTRA_ORDEN =
  'Parte de lo retenido no se puede devolver todavía: otra orden de la persona, o una que manda no entregar, puede ' +
  'alcanzar ese dinero. Pida instrucciones al juzgado en el expediente de cada orden. Si un juzgado ya ordenó qué ' +
  'hacer, anote la resolución y consulte a su abogado para cumplirla a tiempo: por ahora el sistema no libera ese dinero.';

export const DEVOLUCION_POR_AUTORIZAR =
  'Ya hay una devolución pedida: espera a que otra persona la autorice. Todavía no se devuelve nada.';

export const TEXTOS_DE_TERMINACION: Record<FormaDeTerminar, { aviso: string; boton: string }> = {
  directa: {
    aviso:
      'El juzgado manda dejar de retener y la orden sigue vigente: la planilla la retiene hasta que la termine aquí.',
    boton: 'Terminar la orden',
  },
  por_autorizar: {
    aviso:
      'El juzgado manda dejar de retener y la orden sigue vigente: la planilla la retiene hasta que se termine. ' +
      'Como hay otra orden o dinero retenido, lo autoriza otra persona.',
    boton: 'Pedir que se termine',
  },
};

export const ORDEN_REDUCIDA_O_ACLARADA =
  'Una resolución reduce o aclara esta orden. Aquí sigue vigente y la planilla retiene lo que está registrado. Si ' +
  'cambia lo que se retiene, termínela eligiendo esa resolución y registre el mismo día otra con lo que ahora manda ' +
  'retener y la fecha en que se recibió la orden original; la nueva la confirma otra persona. No apruebe planillas de ' +
  'esta persona entre un paso y el otro: se dejaría de retener. Si solo aclara un dato, no la termine: use «Corregir ' +
  'datos de la orden».';

/** El motivo que ya viene escrito al terminar por lo que mandó el juzgado, según lo que dice la resolución. */
export function motivoDelCierre(resolucion: Parameters<typeof tituloDeResolucion>[0]): string {
  const manda =
    resolucion.tipo === 'levantamiento'
      ? 'El juzgado manda dejar de retener'
      : 'Se termina para registrar lo que manda el juzgado';
  return `${manda}: ${tituloDeResolucion(resolucion)}.`;
}

const esLevantamientoPropio = (r: ResolucionDeLaOrden, descuentoId: string): boolean =>
  r.tipo === 'levantamiento' && r.descuentoId === descuentoId && r.sirveParaTerminar;

/** La que queda elegida al terminar: solo si hay un único levantamiento de la ficha; lo demás lo elige la persona. */
export function resolucionPreelegida(resoluciones: ResolucionDeLaOrden[], descuentoId: string): string | null {
  const propios = resoluciones.filter((r) => esLevantamientoPropio(r, descuentoId));
  return propios.length === 1 ? propios[0]!.id : null;
}

export const DE_OTRA_ORDEN = 'registrada en otra orden de la persona';

export const RECUERDE_LA_OTRA_ORDEN =
  'Si cambia lo que se retiene, registre después otra orden por lo que falta, con la fecha de recepción original. Si ' +
  'la resolución solo aclara un dato, no termine la orden.';

/** El levantamiento registrado en la ficha de la orden: nombrar no es levantar. */
export const resolucionQueTermina = (
  resumen: ResumenDeResoluciones | null,
  descuentoId: string,
): ResolucionDeLaOrden | null => resumen?.resoluciones.find((r) => esLevantamientoPropio(r, descuentoId)) ?? null;

/** El aviso de una reducción o aclaración anotada en la ficha; calla si ya hay algo más que decir sobre terminarla. */
export function avisoDeReduccion(
  resumen: ResumenDeResoluciones,
  { id, estado }: Pick<Descuento, 'id' | 'estado'>,
): string | null {
  const yaSeDice = resumen.terminacion !== null || resumen.pendientes.some(({ tipo }) => tipo === 'terminar');
  if (estado !== 'vigente' || yaSeDice) return null;
  const reducida = resumen.resoluciones.some(
    (r) => !r.anulada && r.tipo === 'reduccion_o_aclaracion' && r.descuentoId === id,
  );
  return reducida ? ORDEN_REDUCIDA_O_ACLARADA : null;
}

export const devolucionPedida = ({ pendientes }: Pick<ResumenDeResoluciones, 'pendientes'>): boolean =>
  pendientes.some(({ tipo }) => tipo === 'devolver');
