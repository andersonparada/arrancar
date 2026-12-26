import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { preguntaQueTrae, type EdicionDelOficio } from './edicion-del-oficio';
import { pideReceptor } from './textos-del-oficio';

/** Lo del descuento que pesa al revisar el oficio. */
export interface OrdenQueSeRevisa extends EdicionDelOficio {
  expediente: string;
  fechaDeNotificacion: string;
  alimentosAtrasadosDesde: string;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const MONTO = /^\d+(\.\d{1,2})?$/;

type Regla = [campo: string, falla: boolean, mensaje: string];

const entre = (texto: string, minimo: number, maximo: number): boolean =>
  texto.trim().length >= minimo && texto.trim().length <= maximo;

const delOficio = (e: OrdenQueSeRevisa): Regla[] => [
  ['queTraeElOficio', preguntaQueTrae(e) && !e.queTraeElOficio, 'Diga qué trae este oficio.'],
  ['oficioNumero', !e.oficioSinNumero && !e.oficioNumero.trim(), 'Escriba el número o marque que no trae.'],
  ['oficioFecha', !e.oficioFecha, 'Escriba la fecha del oficio.'],
  [
    'oficioFecha',
    !!e.oficioFecha && !!e.fechaDeNotificacion && e.oficioFecha > (e.oficioHasta || e.fechaDeNotificacion),
    'El oficio no puede ser posterior al día en que se recibió.',
  ],
  ['recibidaPor', !entre(e.recibidaPor, 3, 150), 'Escriba quién lo recibió: nombre y puesto.'],
  ['recibidaALas', !!e.recibidaALas && !HORA.test(e.recibidaALas), 'Escriba la hora como 14:30.'],
  ['origenDeLaHora', !!e.recibidaALas && !e.origenDeLaHora, 'Diga de dónde sale la hora.'],
];

function deLaEntrega(e: OrdenQueSeRevisa): Regla[] {
  const conTexto = pideReceptor(e.entregaOrdenada);
  return [
    ['entregaOrdenada', !e.entregaOrdenada, 'Diga a quién manda entregar el oficio.'],
    ['receptorOrdenado', conTexto && !entre(e.receptorOrdenado, 3, 150), 'Escriba el juzgado o el titular.'],
    [
      'cuentaDeEntrega',
      e.entregaOrdenada === 'a_una_cuenta' && !entre(e.cuentaDeEntrega, 3, 60),
      'Escriba la cuenta donde se deposita.',
    ],
  ];
}

const montoValido = (texto: string): boolean => {
  const limpio = sinMiles(texto.trim());
  return limpio === '' || (MONTO.test(limpio) && Number(limpio) > 0);
};

const deLosAlimentos = (e: OrdenQueSeRevisa): Regla[] => [
  ['inicioSegunElOficio', !e.inicioSegunElOficio, 'Diga desde cuándo rige según el oficio.'],
  ['rigeDesde', e.inicioSegunElOficio === 'fecha' && !e.rigeDesde, 'Escriba desde qué fecha rige.'],
  ['traeAtrasos', !e.traeAtrasos, 'Diga si manda cobrar atrasos.'],
  [
    'alimentosAtrasadosDesde',
    e.traeAtrasos === 'si' && !e.alimentosAtrasadosDesde,
    'Escriba desde cuándo se deben los atrasos.',
  ],
  ['montoDeAtrasos', e.traeAtrasos === 'si' && !montoValido(e.montoDeAtrasos), 'Escriba un monto mayor que cero.'],
  ['alcanzaLoRetenido', !e.alcanzaLoRetenido, 'Diga si alcanza lo ya retenido.'],
];

/** Errores del oficio que se ven sin el servidor, por campo. */
export function erroresDelOficio(edicion: OrdenQueSeRevisa, esAlimentos: boolean): Record<string, string> {
  const reglas = [...delOficio(edicion), ...deLaEntrega(edicion), ...(esAlimentos ? deLosAlimentos(edicion) : [])];
  return Object.fromEntries(reglas.filter(([, falla]) => falla).map(([campo, , mensaje]) => [campo, mensaje]));
}
