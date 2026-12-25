import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type {
  DatosDeResolucion,
  DestinoDeLoRetenido,
  Firmeza,
  Resolucion,
  TipoDeAutorizacion,
  TipoDeResolucion,
} from '../../servicios/embargos.tipos';

export const NOMBRES_DE_RESOLUCION: Record<TipoDeResolucion, string> = {
  entrega: 'Manda entregar',
  levantamiento: 'Levanta la orden',
  no_pagar: 'Manda no entregar lo retenido',
  reduccion_o_aclaracion: 'Reduce o aclara la orden',
  reparto: 'Reparte entre órdenes',
  sobre_lo_retenido: 'Dice qué hacer con lo retenido',
};

export const NOMBRES_DE_DESTINO: Record<DestinoDeLoRetenido, string> = {
  devolver_al_trabajador: 'Devolver al trabajador',
  entregar_al_acreedor: 'Entregar al acreedor',
  entregar_al_juzgado: 'Entregar al juzgado',
  no_lo_dice: 'No lo dice',
};

export const NOMBRES_DE_FIRMEZA: Record<Firmeza, string> = {
  consta: 'Consta que está firme',
  no_consta: 'No consta',
  ordena_cumplir_ya: 'Ordena cumplir de inmediato',
};

const RIESGOS_SIN_FIRMEZA: Partial<Record<TipoDeAutorizacion, string>> = {
  devolver:
    'si después se revoca, lo devuelto puede ser difícil de recuperar. Si tiene duda, pregunte al juzgado antes de entregar.',
  terminar: 'si después se revoca, la orden ya habrá dejado de retener.',
};

/** El aviso para quien pide o autoriza con una resolución que no consta firme; avisa, no impide. */
export function avisoDeFirmeza(
  tipo: TipoDeAutorizacion,
  resolucion: Pick<Resolucion, 'firmeza'> | null,
): string | null {
  const riesgo = RIESGOS_SIN_FIRMEZA[tipo];
  // Una resolución de devolver que no dice nada de la firmeza se trata como «No consta».
  const firmeza = resolucion?.firmeza ?? (tipo === 'devolver' && resolucion ? 'no_consta' : null);
  if (!riesgo || firmeza !== 'no_consta') return null;
  return `No consta que la resolución esté firme: ${riesgo}`;
}

export interface EdicionDeResolucion {
  tipo: TipoDeResolucion | null;
  numero: string;
  sinNumero: boolean;
  fecha: string;
  recibidaEl: string;
  recibidaPor: string;
  dejaDeRetenerDesde: string;
  destinoDeLoRetenido: DestinoDeLoRetenido | null;
  firmeza: Firmeza | null;
  montoAlcanzado: string;
  notas: string;
  /** Si favorece a la orden de la ficha; solo se pregunta cuando nombra otras. */
  favoreceAEsta: 'si' | 'no' | null;
  /** Las otras órdenes que nombra y si las favorece. */
  otras: Record<string, 'nombra' | 'favorece'>;
  /** En un levantamiento o en «qué hacer con lo retenido»: la comunicación llegó del juzgado, no es una copia que trae la persona. */
  llegoDelJuzgado: boolean;
}

export const resolucionVacia = (hoy: string): EdicionDeResolucion => ({
  tipo: null,
  numero: '',
  sinNumero: false,
  fecha: '',
  recibidaEl: hoy,
  recibidaPor: '',
  dejaDeRetenerDesde: '',
  destinoDeLoRetenido: null,
  firmeza: null,
  montoAlcanzado: '',
  notas: '',
  favoreceAEsta: null,
  otras: {},
  llegoDelJuzgado: false,
});

/** Qué campos lleva cada tipo. */
export const camposDeResolucion = (tipo: TipoDeResolucion | null) => ({
  esLevantamiento: tipo === 'levantamiento',
  pideDestino: tipo === 'levantamiento' || tipo === 'sobre_lo_retenido',
  pideFirmeza: tipo === 'levantamiento' || tipo === 'sobre_lo_retenido',
  pideMonto: tipo === 'no_pagar',
});

/** En una orden de no entregar, favorecer no tiene efecto y no se pregunta. */
export const preguntaSiFavorece = ({ tipo, otras }: Pick<EdicionDeResolucion, 'tipo' | 'otras'>): boolean =>
  tipo !== 'no_pagar' && Object.keys(otras).length > 0;

/** La firmeza es obligatoria al levantar y al mandar devolver. */
const faltaLaFirmeza = ({ tipo, firmeza, destinoDeLoRetenido }: EdicionDeResolucion): boolean =>
  !firmeza &&
  (tipo === 'levantamiento' || (tipo === 'sobre_lo_retenido' && destinoDeLoRetenido === 'devolver_al_trabajador'));

/** A «qué hacer con lo retenido» no se responde «no lo dice». */
export const destinosDe = (tipo: TipoDeResolucion | null): DestinoDeLoRetenido[] =>
  (Object.keys(NOMBRES_DE_DESTINO) as DestinoDeLoRetenido[]).filter(
    (destino) => tipo !== 'sobre_lo_retenido' || destino !== 'no_lo_dice',
  );

type Regla = [campo: string, falla: boolean, mensaje: string];

function reglasDeFechas(e: EdicionDeResolucion, hoy: string): Regla[] {
  return [
    ['fecha', !e.fecha, 'Escriba la fecha de la resolución.'],
    ['fecha', !!e.fecha && e.fecha > e.recibidaEl, 'No puede ser posterior al día en que se recibió.'],
    ['recibidaEl', !e.recibidaEl || e.recibidaEl > hoy, 'Escriba cuándo se recibió; no puede ser futura.'],
  ];
}

function reglasDelTipo(e: EdicionDeResolucion): Regla[] {
  const campos = camposDeResolucion(e.tipo);
  const monto = sinMiles(e.montoAlcanzado.trim());
  const elijaDestino = 'Elija qué ordena la resolución sobre lo retenido.';
  return [
    [
      'destinoDeLoRetenido',
      campos.pideDestino && !e.destinoDeLoRetenido,
      campos.esLevantamiento ? `${elijaDestino} Si no lo menciona, elija «No lo dice».` : elijaDestino,
    ],
    ['firmeza', faltaLaFirmeza(e), 'Diga si consta que está firme.'],
    ['favoreceAEsta', preguntaSiFavorece(e) && e.favoreceAEsta === null, 'Diga si favorece a esta orden.'],
    [
      'montoAlcanzado',
      campos.pideMonto && monto !== '' && !(Number(monto) > 0),
      'Escriba un monto mayor que cero, o déjelo vacío.',
    ],
    [
      'llegoDelJuzgado',
      campos.pideDestino && !e.llegoDelJuzgado,
      'Confirme que llegó del juzgado. Una copia que trae la persona no basta.',
    ],
  ];
}

export function erroresDeResolucion(edicion: EdicionDeResolucion, hoy: string): Record<string, string> {
  const reglas: Regla[] = [
    ['tipo', !edicion.tipo, 'Elija qué dice la resolución.'],
    ['numero', !edicion.sinNumero && !edicion.numero.trim(), 'Escriba el número o marque que no trae.'],
    ['recibidaPor', edicion.recibidaPor.trim().length < 3, 'Escriba quién la recibió: nombre y puesto.'],
    ...reglasDeFechas(edicion, hoy),
    ...reglasDelTipo(edicion),
  ];
  return Object.fromEntries(reglas.filter(([, falla]) => falla).map(([campo, , mensaje]) => [campo, mensaje]));
}

export function datosDeResolucion(edicion: EdicionDeResolucion): DatosDeResolucion {
  const campos = camposDeResolucion(edicion.tipo);
  return {
    tipo: edicion.tipo!,
    numero: edicion.sinNumero ? null : textoONulo(edicion.numero),
    fecha: edicion.fecha,
    recibidaEl: edicion.recibidaEl,
    recibidaPor: edicion.recibidaPor.trim(),
    dejaDeRetenerDesde: campos.esLevantamiento ? textoONulo(edicion.dejaDeRetenerDesde) : null,
    destinoDeLoRetenido: campos.pideDestino ? edicion.destinoDeLoRetenido : null,
    firmeza: campos.pideFirmeza ? edicion.firmeza : null,
    montoAlcanzado: campos.pideMonto ? textoONulo(sinMiles(edicion.montoAlcanzado)) : null,
    notas: textoONulo(edicion.notas),
    favoreceAEsta: Object.keys(edicion.otras).length
      ? preguntaSiFavorece(edicion) && edicion.favoreceAEsta === 'si'
      : null,
    otrasOrdenes: Object.entries(edicion.otras).map(([descuentoId, como]) => ({
      descuentoId,
      favorecida: como === 'favorece',
    })),
  };
}

/** «Levanta la orden · No. L-1 · 05/12/2026». */
export const tituloDeResolucion = ({ tipo, numero, fecha }: Pick<Resolucion, 'tipo' | 'numero' | 'fecha'>): string =>
  `${NOMBRES_DE_RESOLUCION[tipo]} · ${numero ? `No. ${numero}` : 'sin número'} · ${formatearFecha(fecha)}`;

/** Lo que se confirma antes de registrar; una orden de no entregar además frena la devolución. */
export function resumenDeLaResolucion(edicion: EdicionDeResolucion): string {
  const efecto =
    edicion.tipo === 'no_pagar'
      ? 'La orden sigue reteniendo. Mientras esta resolución esté anotada, lo que alcance no se devuelve.'
      : 'Anotarla no mueve dinero ni cambia la orden por sí sola. Si fija un plazo, cúmplalo.';
  return `Se anota «${tituloDeResolucion(datosDeResolucion(edicion))}», recibida por ${edicion.recibidaPor.trim()}. ${efecto}`;
}
