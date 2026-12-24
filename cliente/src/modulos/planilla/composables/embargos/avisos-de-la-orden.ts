import type { FormaDeTerminar, ResolucionDeLaOrden, ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import { tituloDeResolucion } from './edicion-de-resolucion';

export const RETENIDO_POR_OTRA_ORDEN =
  'Parte de lo retenido no se puede devolver: otra orden de la persona, o una de no pagar, alcanza ese dinero. Pida ' +
  'instrucciones al juzgado en el expediente de cada orden; anotar otra resolución aquí no lo libera.';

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

/** El motivo que ya viene escrito al terminar por lo que mandó el juzgado. */
export const motivoDelLevantamiento = (resolucion: Parameters<typeof tituloDeResolucion>[0]): string =>
  `El juzgado manda dejar de retener: ${tituloDeResolucion(resolucion)}.`;

export const resolucionQueTermina = (resumen: ResumenDeResoluciones | null): ResolucionDeLaOrden | null =>
  resumen?.resoluciones.find(({ sirveParaTerminar }) => sirveParaTerminar) ?? null;

export const devolucionPedida = ({ pendientes }: Pick<ResumenDeResoluciones, 'pendientes'>): boolean =>
  pendientes.some(({ tipo }) => tipo === 'devolver');
