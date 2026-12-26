import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type {
  AlcanceDeLoRetenido,
  AtrasosDelOficio,
  DatosDelOficio,
  EntregaOrdenada,
  InicioSegunElOficio,
  OrdenDeEmbargo,
  OrigenDeLaHora,
  RespuestaSobreElExpediente,
} from '../../servicios/embargos.tipos';
import { pideReceptor } from './textos-del-oficio';

/** Lo del oficio como se escribe en la ventana de un embargo. */
export interface EdicionDelOficio {
  oficioNumero: string;
  oficioSinNumero: boolean;
  oficioFecha: string;
  recibidaPor: string;
  recibidaALas: string;
  origenDeLaHora: OrigenDeLaHora | null;
  entregaOrdenada: EntregaOrdenada | null;
  receptorOrdenado: string;
  cuentaDeEntrega: string;
  queTraeElOficio: RespuestaSobreElExpediente | null;
  /** El expediente del que el servidor dijo que ya hay otra orden vigente: solo con él se pregunta qué trae. */
  expedientePreguntado: string | null;
  inicioSegunElOficio: InicioSegunElOficio | null;
  rigeDesde: string;
  traeAtrasos: AtrasosDelOficio | null;
  montoDeAtrasos: string;
  alcanzaLoRetenido: AlcanceDeLoRetenido | null;
  /** La orden que se continúa (reducción, aclaración o reemplazo); `null` si es una orden nueva. */
  continuaAId: string | null;
  /** En una continuación, hasta qué día puede fecharse el oficio; vacío, hasta la recepción. */
  oficioHasta: string;
}

/** El código con que el servidor pregunta qué trae el oficio. */
export const FALTA_QUE_TRAE = 'falta_que_trae_el_oficio';

export const oficioVacio = (): EdicionDelOficio => ({
  oficioNumero: '',
  oficioSinNumero: false,
  oficioFecha: '',
  recibidaPor: '',
  recibidaALas: '',
  origenDeLaHora: null,
  entregaOrdenada: null,
  receptorOrdenado: '',
  cuentaDeEntrega: '',
  queTraeElOficio: null,
  expedientePreguntado: null,
  inicioSegunElOficio: null,
  rigeDesde: '',
  traeAtrasos: null,
  montoDeAtrasos: '',
  alcanzaLoRetenido: null,
  continuaAId: null,
  oficioHasta: '',
});

/** ¿Hay que decir qué trae el oficio? Al cambiar el expediente la pregunta deja de tener sentido. */
export const preguntaQueTrae = ({
  expedientePreguntado,
  expediente,
}: Pick<EdicionDelOficio, 'expedientePreguntado'> & { expediente: string }): boolean =>
  expedientePreguntado !== null && expedientePreguntado.trim() === expediente.trim();

/** Lo guardado de la orden; una orden anterior a estos datos llega vacía para completarla. */
export function oficioDe(orden: OrdenDeEmbargo | null | undefined, expediente: string | null = null): EdicionDelOficio {
  if (!orden) return oficioVacio();
  return {
    oficioNumero: textoDeEdicion(orden.oficioNumero),
    oficioSinNumero: orden.oficioSinNumero,
    oficioFecha: textoDeEdicion(orden.oficioFecha),
    recibidaPor: textoDeEdicion(orden.recibidaPor),
    recibidaALas: textoDeEdicion(orden.recibidaALas).slice(0, 5),
    origenDeLaHora: orden.origenDeLaHora,
    entregaOrdenada: orden.entregaOrdenada,
    receptorOrdenado: textoDeEdicion(orden.receptorOrdenado),
    cuentaDeEntrega: textoDeEdicion(orden.cuentaDeEntrega),
    queTraeElOficio: orden.queTraeElOficio,
    expedientePreguntado: orden.queTraeElOficio === null ? null : (expediente ?? ''),
    inicioSegunElOficio: orden.inicioSegunElOficio,
    rigeDesde: textoDeEdicion(orden.rigeDesde),
    traeAtrasos: orden.traeAtrasos,
    montoDeAtrasos: textoDeEdicion(orden.montoDeAtrasos),
    alcanzaLoRetenido: orden.alcanzaLoRetenido,
    continuaAId: null,
    // El día de la resolución no viene con la orden: en una continuación lo revisa el servidor.
    oficioHasta: orden.ordenOriginalId ? '9999-12-31' : '',
  };
}

const deLaEntrega = (e: EdicionDelOficio) => ({
  entregaOrdenada: e.entregaOrdenada,
  // Al beneficiario su nombre lo pone el servidor.
  receptorOrdenado: pideReceptor(e.entregaOrdenada) ? textoONulo(e.receptorOrdenado) : null,
  cuentaDeEntrega: e.entregaOrdenada === 'a_una_cuenta' ? textoONulo(e.cuentaDeEntrega) : null,
});

const deLosAlimentos = (e: EdicionDelOficio, esAlimentos: boolean) => {
  const conAtrasos = esAlimentos && e.traeAtrasos === 'si';
  return {
    inicioSegunElOficio: esAlimentos ? e.inicioSegunElOficio : null,
    rigeDesde: esAlimentos && e.inicioSegunElOficio === 'fecha' ? textoONulo(e.rigeDesde) : null,
    traeAtrasos: esAlimentos ? e.traeAtrasos : null,
    montoDeAtrasos: conAtrasos ? textoONulo(sinMiles(e.montoDeAtrasos)) : null,
    alcanzaLoRetenido: esAlimentos ? e.alcanzaLoRetenido : null,
  };
};

/** Lo que se manda del oficio de un embargo. */
export function datosDelOficio(
  edicion: EdicionDelOficio & { expediente: string },
  esAlimentos: boolean,
): DatosDelOficio {
  const hora = textoONulo(edicion.recibidaALas);
  return {
    oficioNumero: edicion.oficioSinNumero ? null : textoONulo(edicion.oficioNumero),
    oficioSinNumero: edicion.oficioSinNumero,
    oficioFecha: textoONulo(edicion.oficioFecha),
    recibidaPor: textoONulo(edicion.recibidaPor),
    recibidaALas: hora,
    origenDeLaHora: hora ? edicion.origenDeLaHora : null,
    ...deLaEntrega(edicion),
    queTraeElOficio: preguntaQueTrae(edicion) ? edicion.queTraeElOficio : null,
    ...deLosAlimentos(edicion, esAlimentos),
    ...(edicion.continuaAId ? { continuaAId: edicion.continuaAId } : {}),
  };
}

const seisMesesAntes = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio!, mes! - 7, dia!)).toISOString().slice(0, 10);
};

/** ¿Los atrasos son de más de seis meses antes de recibir la orden? Entonces conviene registrar dos órdenes. */
export const atrasosPorSeparar = (atrasosDesde: string, recibidaEl: string): boolean =>
  atrasosDesde !== '' && recibidaEl !== '' && atrasosDesde < seisMesesAntes(recibidaEl);

/** Alimentos «No los ordena» con un monto total suelen ser un cobro de pensiones vencidas: se avisa, sin impedir. */
export const totalQueContradiceLosAtrasos = ({
  traeAtrasos,
  montoTotal,
}: Pick<EdicionDelOficio, 'traeAtrasos'> & { montoTotal: string }): boolean =>
  traeAtrasos === 'no_los_ordena' && montoTotal.trim() !== '';
