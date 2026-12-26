/**
 * «Corregir el pago» de lo que salió del dinero guardado (dictamen del contador, 2026-12-26): solo cambian el día en que
 * se entregó, quién pagó y la firma o huella. Las personas y los montos van por otros caminos.
 */
import type { AvisoDePago } from './avisos-de-pago.js';
import type { ConstanciaDeEntrega, PagoDePlanilla } from './datos-de-pago.js';
import { CorreccionSinCambios, PagoNoCorregible } from './errores-de-correccion.js';

export interface ConstanciaCorregida {
  reciboId: string;
  constancia: ConstanciaDeEntrega;
}

export interface CambiosDelPago {
  /** El día en que de verdad se entregó el dinero. */
  fechaDeEntrega: string;
  pagador: string;
  constancias: ConstanciaCorregida[];
}

/** El día en que se entregó: el escrito aparte o, sin él, el de los libros. */
export const diaDeEntrega = (pago: Pick<PagoDePlanilla, 'fecha' | 'fechaDeEntrega'>): string =>
  pago.fechaDeEntrega ?? pago.fecha;

/** Lo que se guarda aparte: nada si es el mismo día de los libros. */
export const fechaAparte = (dia: string | null | undefined, fechaContable: string): string | null =>
  dia && dia !== fechaContable ? dia : null;

/** Solo un pago vigente en efectivo sin banco. @throws PagoNoCorregible */
export function exigirPagoCorregible({ forma, estado }: Pick<PagoDePlanilla, 'forma' | 'estado'>): void {
  if (estado !== 'vigente' || forma !== 'efectivo_sin_banco') throw new PagoNoCorregible();
}

/** Las constancias que de verdad cambian, de personas vigentes del pago. @throws PagoNoCorregible */
export function constanciasQueCambian(pago: PagoDePlanilla, pedidas: ConstanciaCorregida[]): ConstanciaCorregida[] {
  return pedidas.filter(({ reciboId, constancia }) => {
    const recibo = pago.recibos.find((r) => r.reciboId === reciboId && r.vigente);
    if (!recibo) throw new PagoNoCorregible();
    return recibo.constancia !== constancia;
  });
}

/** @throws CorreccionSinCambios */
export function exigirAlgunCambio(pago: PagoDePlanilla, cambios: CambiosDelPago): void {
  const igual =
    cambios.fechaDeEntrega === diaDeEntrega(pago) &&
    cambios.pagador === pago.pagador &&
    cambios.constancias.length === 0;
  if (igual) throw new CorreccionSinCambios();
}

export interface CondicionesDeLaFecha {
  /** Algún conteo desde la menor de las dos fechas, incluida. */
  hayConteoDesde: boolean;
  /** La salida del dinero guardado sigue con la fecha del pago (deja de estarlo tras «Deshacer entrega»). */
  salidaEnLaFecha: boolean;
  /** Los meses de las dos fechas admiten partidas. */
  mesesAbiertos: boolean;
  /** La menor de las dos fechas no es anterior al inicio de la contabilidad (cierto si no hay inicio). */
  desdeElInicio: boolean;
}

/** Con partidas (la fecha de los libros se mueve) o solo escribiendo el día en que se entregó. */
export const seMuevenLosLibros = (condiciones: CondicionesDeLaFecha): boolean => {
  const { hayConteoDesde, salidaEnLaFecha, mesesAbiertos, desdeElInicio } = condiciones;
  return !hayConteoDesde && salidaEnLaFecha && mesesAbiertos && desdeElInicio;
};

/** Un día anterior al inicio de la contabilidad no mueve los libros: se avisa dónde quedó el pago. */
export function avisoDeAntesDelInicio(datos: { dia: string; inicio: string | null; fecha: string }): AvisoDePago[] {
  const { dia, inicio, fecha } = datos;
  if (inicio === null || dia >= inicio) return [];
  const detalle =
    `El ${fechaEnPalabras(dia)} es anterior al inicio de la contabilidad (${fechaEnPalabras(inicio)}). Se guardó el ` +
    `día de entrega, pero en los libros el pago sigue el ${fechaEnPalabras(fecha)}. Avise a su contador para que ` +
    'revise los saldos de apertura.';
  return [{ codigo: 'antes_del_inicio_de_la_contabilidad', detalle }];
}

/** Lo que ya se pagó a la SAT de los dos meses entre los que pasó el ISR. */
export interface PagosDeLosMeses {
  origenPagado: boolean;
  destinoPagado: boolean;
}

function sobreLoPagado(antes: string, despues: string, { origenPagado, destinoPagado }: PagosDeLosMeses): string[] {
  const frases = [
    ...(origenPagado
      ? [
          `El ISR de ${mesConAnio(antes)} ya se pagó a la SAT. No anule ese pago ni pague otra vez en ` +
            `${mesConAnio(despues)} sin hablar antes con su contador.`,
        ]
      : []),
    ...(destinoPagado
      ? [`El ISR de ${mesConAnio(despues)} ya se pagó a la SAT sin esta parte: falta la diferencia, no el total.`]
      : []),
  ];
  return frases.length ? frases : ['Si alguno de los dos meses ya se declaró, avise a su contador.'];
}

/** Al corregir el día con el ISR contado por pago: de qué mes a cuál pasa y qué no hacer con lo ya pagado. */
export function avisoDeCambioDeMesDelIsr(cambio: { antes: string; despues: string } & PagosDeLosMeses): AvisoDePago[] {
  const { antes, despues } = cambio;
  if (antes.slice(0, 7) === despues.slice(0, 7)) return [];
  const detalle = [
    `El dinero se entregó el ${fechaEnPalabras(despues)}: el ISR retenido pasa de ${mesConAnio(antes)} a ` +
      `${mesConAnio(despues)}.`,
    ...sobreLoPagado(antes, despues, cambio),
    'El IGSS no cambia.',
  ].join(' ');
  return [{ codigo: 'isr_cambia_de_mes', detalle }];
}

const MESES = [
  ...['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio'],
  ...['julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
];

export const fechaEnPalabras = (fecha: string): string => fecha.split('-').reverse().join('/');

/** «noviembre de 2026». */
export const mesConAnio = (fecha: string): string => `${MESES[Number(fecha.slice(5, 7)) - 1]!} de ${fecha.slice(0, 4)}`;

/** El ISR retenido cuenta en el mes en que se entregó; el IGSS sigue el de la planilla y no se mueve. */
export function avisoDelMesDelIsr(antes: string, despues: string): AvisoDePago[] {
  if (antes.slice(0, 7) === despues.slice(0, 7)) return [];
  const mes = MESES[Number(despues.slice(5, 7)) - 1]!;
  const detalle =
    `El dinero se entregó el ${fechaEnPalabras(despues)}: el ISR retenido cuenta en ${mes}. Si ${mes} ya se ` +
    'declaró o se pagó, avise a su contador. El IGSS no cambia.';
  return [{ codigo: 'isr_cambia_de_mes', detalle }];
}

export const AVISO_DE_DICIEMBRE_CERRADO: AvisoDePago = {
  codigo: 'diciembre_cerrado',
  detalle:
    'Diciembre ya está cerrado: su contador decide si lo corrige o lo explica en los estados del año. ' +
    'El sistema no lo hace solo.',
};

export const AVISO_DE_LA_BOLETA: AvisoDePago = {
  codigo: 'boleta_por_reimprimir',
  detalle: 'Si ya firmaron la boleta con la otra fecha, imprima la corregida, que la firmen y guarde las dos.',
};
