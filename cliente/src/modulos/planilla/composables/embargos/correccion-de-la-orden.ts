import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import { estaPendiente } from '../descuentos/detalles-del-embargo';
import type { EdicionDeDescuento } from '../descuentos/edicion-de-descuento';
import {
  erroresDeLoQuePide,
  partesDeLoRetenido,
  resumenDeLoQuePide,
  type QuePaso,
} from './correccion-de-lo-que-se-retiene';
import { erroresDeLaClase, resumenDeLaClase } from './correccion-de-clase';
import { datosDelOficio, oficioDe } from './edicion-del-oficio';
import { erroresDelOficio } from './errores-del-oficio';
import { quedaPorAutorizar } from './resultado-por-autorizar';
import { NOMBRES_DE_ENTREGA } from './textos-del-oficio';

/** Lo que de una orden ya aplicada se corrige por aparte; cada parte tiene su propia ruta en el servidor. */
export type ParteDeLaOrden = 'oficio' | 'recepcion' | 'entrega' | 'lo_que_pide' | 'clase';

export interface OpcionDeCorreccion {
  valor: ParteDeLaOrden;
  texto: string;
  /** Lo que dice el botón de la ficha, si no es el de siempre de la parte. */
  boton?: string;
  /** Por qué hoy no se puede elegir; `null` si sí se puede. */
  bloqueo: string | null;
}

const YA_PEDIDO = 'Ya se pidió un cambio y espera a otra persona: resuélvalo o retírelo antes.';

function bloqueoDeLaEntrega(descuento: Descuento): string | null {
  if (descuento.orden?.porCompletar) return 'Complete primero los datos del oficio.';
  return estaPendiente(descuento, 'cambiar_entrega') ? YA_PEDIDO : null;
}

export const partesDeLaOrden = (descuento: Descuento): OpcionDeCorreccion[] => [
  {
    valor: 'oficio',
    texto: descuento.orden?.porCompletar ? 'Completar los datos del oficio' : 'Los datos del oficio',
    bloqueo: null,
  },
  {
    valor: 'recepcion',
    texto: 'La fecha en que se recibió',
    bloqueo: estaPendiente(descuento, 'corregir_recepcion') ? YA_PEDIDO : null,
  },
  { valor: 'entrega', texto: 'A quién se entrega', bloqueo: bloqueoDeLaEntrega(descuento) },
  ...partesDeLoRetenido(descuento),
];

export interface CorreccionDeLaOrden {
  /** La orden como está guardada: de ella sale lo que la parte elegida no muestra. */
  descuento: Descuento;
  parte: ParteDeLaOrden;
  edicion: EdicionDeDescuento;
  motivo: string;
  /** La resolución que ordena cambiar la entrega, si la hay. */
  resolucionId: string | null;
  /** El papel que respalda una corrección de lo retenido o de la clase. */
  documentoDeRespaldo: string;
  /** ¿El oficio siempre dijo esto, o el juez lo cambió? */
  quePaso: QuePaso;
  /** Al pasar a alimentos: si el oficio dice que también se tome de la indemnización. */
  indemnizacion: 'si' | 'no' | null;
}

/** ¿Los datos del oficio incluyen a quién se entrega? Solo mientras la orden está por completar. */
export const entregaEnElOficio = ({ orden }: Pick<Descuento, 'orden'>): boolean => !orden || orden.porCompletar;

/** La edición con la que se revisa y envía el oficio: la entrega que no se ve es la guardada, no la que se escribió. */
function edicionDelOficioALaVista({ descuento, edicion }: CorreccionDeLaOrden): EdicionDeDescuento {
  if (entregaEnElOficio(descuento)) return edicion;
  const { entregaOrdenada, receptorOrdenado, cuentaDeEntrega } = oficioDe(descuento.orden);
  return { ...edicion, entregaOrdenada, receptorOrdenado, cuentaDeEntrega };
}

const errorDelMotivo = (motivo: string): Record<string, string> => {
  const largo = motivo.trim().length;
  return largo < 10 || largo > 300 ? { motivo: 'Escriba el motivo (de 10 a 300 letras).' } : {};
};

function erroresDeLaRecepcion(edicion: EdicionDeDescuento, antes: string | null, hoy: string): Record<string, string> {
  const fecha = edicion.fechaDeNotificacion;
  if (!fecha || fecha > hoy) return { fechaDeNotificacion: 'Escriba cuándo se recibió; no puede ser futura.' };
  if (fecha === antes) return { fechaDeNotificacion: 'La orden ya dice esa fecha.' };
  if (edicion.oficioFecha && edicion.oficioFecha > fecha) {
    return { fechaDeNotificacion: 'No puede ser anterior a la fecha del oficio.' };
  }
  return {};
}

const LO_DE_LA_ENTREGA = ['entregaOrdenada', 'receptorOrdenado', 'cuentaDeEntrega'];

function erroresDeLaEntrega(edicion: EdicionDeDescuento): Record<string, string> {
  const todos = erroresDelOficio(edicion, false);
  return Object.fromEntries(Object.entries(todos).filter(([campo]) => LO_DE_LA_ENTREGA.includes(campo)));
}

/** Lo que se ve mal sin el servidor, por campo. */
export function erroresDeLaCorreccion(
  correccion: CorreccionDeLaOrden,
  datos: { fechaDeAntes: string | null; hoy: string },
): Record<string, string> {
  const { parte, edicion, motivo } = correccion;
  if (parte === 'lo_que_pide') return erroresDeLoQuePide(correccion, correccion.descuento);
  if (parte === 'clase') return erroresDeLaClase(correccion);
  if (parte === 'oficio') {
    return erroresDelOficio(edicionDelOficioALaVista(correccion), edicion.clase === 'embargo_alimentos');
  }
  const deLaParte =
    parte === 'entrega' ? erroresDeLaEntrega(edicion) : erroresDeLaRecepcion(edicion, datos.fechaDeAntes, datos.hoy);
  return { ...deLaParte, ...errorDelMotivo(motivo) };
}

export function oficioPorEnviar(correccion: CorreccionDeLaOrden) {
  const { motivo } = correccion;
  const edicion = edicionDelOficioALaVista(correccion);
  const esAlimentos = edicion.clase === 'embargo_alimentos';
  const conAtrasos = esAlimentos && edicion.traeAtrasos === 'si';
  return {
    ...datosDelOficio(edicion, esAlimentos),
    alimentosAtrasadosDesde: conAtrasos ? textoONulo(edicion.alimentosAtrasadosDesde) : null,
    motivo: textoONulo(motivo),
  };
}

export function entregaPorEnviar({ edicion, motivo, resolucionId }: CorreccionDeLaOrden) {
  const { entregaOrdenada, receptorOrdenado, cuentaDeEntrega } = datosDelOficio(edicion, false);
  return { entregaOrdenada, receptorOrdenado, cuentaDeEntrega, resolucionId, motivo: motivo.trim() };
}

export const recepcionPorEnviar = ({ edicion, motivo }: CorreccionDeLaOrden) => ({
  fechaDeNotificacion: edicion.fechaDeNotificacion,
  motivo: motivo.trim(),
});

/** Lo que se confirma antes de enviar. */
export function resumenDeLaCorreccion(
  correccion: CorreccionDeLaOrden,
  { persona, fechaDeAntes }: { persona: string; fechaDeAntes: string | null },
): string {
  const { parte, edicion, descuento } = correccion;
  if (parte === 'lo_que_pide') return resumenDeLoQuePide(correccion, descuento, persona);
  if (parte === 'clase') return resumenDeLaClase(persona, descuento);
  const orden = `la orden de ${persona}, expediente ${edicion.expediente || '—'}`;
  if (parte === 'oficio') {
    return `Se corrigen los datos del oficio de ${orden}. Lo ya retenido no cambia. Lo que afecte a otra orden o a dinero retenido queda por autorizar por otra persona.`;
  }
  if (parte === 'recepcion') {
    return `En ${orden}, la fecha de recepción pasa del ${formatearFecha(fechaDeAntes)} al ${formatearFecha(edicion.fechaDeNotificacion)}. La planilla la usa para ordenar los embargos de la misma clase. Si la orden ya se aplicó, tiene dinero retenido o compite con otra, lo autoriza otra persona.`;
  }
  const entrega = edicion.entregaOrdenada ? NOMBRES_DE_ENTREGA[edicion.entregaOrdenada].toLowerCase() : '—';
  return `En ${orden}, lo retenido se entregará ${entrega}. Si una planilla aprobada ya aplicó la orden, lo autoriza otra persona y mientras tanto rige lo de antes.`;
}

/** Solo se da por hecho lo que se hizo; `null` si no se cambió ni se pidió nada. */
export function mensajeDeLaCorreccion(parte: ParteDeLaOrden, advertencias: readonly AvisoDePago[] | undefined) {
  if (advertencias?.some(({ codigo }) => codigo === 'sin_cambios')) return null;
  if (!quedaPorAutorizar(advertencias)) return 'Datos de la orden corregidos.';
  return parte === 'oficio'
    ? 'Una parte quedó por autorizar y rige cuando otra persona la apruebe; lo demás ya se guardó.'
    : 'Enviado para que otra persona lo autorice. Mientras tanto rige lo de antes.';
}
