/** La ventana de pago: qué partes se pagan, cuánto, cómo salió el dinero y qué falta escribir. */
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import type {
  DatosDePagoDeRetencion,
  MedioRealDeRetencion,
  ReasignacionPorPagar,
  Retencion,
} from '../../servicios/retenciones.tipos';
import { esDeEmbargo, sumar } from './grupos-de-retencion';

/** En un pago no van juntas una excepción y algo liberado: se eligen aparte. */
export type PartesPorPagar = 'libre' | 'liberado' | 'ambas';

export interface EdicionDePagoDeRetencion {
  abierta: boolean;
  lineas: Retencion[];
  /** Lo que pasó de otra orden; con ellos la ventana no lleva líneas, porque se paga aparte. */
  traslados: ReasignacionPorPagar[];
  /** Las líneas o los traslados que se van a pagar. */
  elegidas: string[];
  partes: PartesPorPagar;
  cuentaBancariaId: string | null;
  medioReal: MedioRealDeRetencion | null;
  pagador: string;
  referenciaDelMedio: string;
  fecha: string;
  motivoDeSeparacion: string;
  comprobanteNumero: string;
  comprobanteFecha: string;
}

const tieneLibre = ({ sinDisputa }: Retencion): boolean => sinDisputa.puedePagar;
const tieneLiberado = ({ liberada }: Retencion): boolean => liberada.puedePagar;

const conExcepcionEn = (lineas: readonly Retencion[]): boolean => lineas.some((l) => l.sinDisputa.conExcepcion);

/** Las opciones de qué pagar; «Las dos» solo si caben en el mismo pago. */
export function opcionesDePartes(lineas: readonly Retencion[]): PartesPorPagar[] {
  const libre = lineas.some(tieneLibre);
  const liberado = lineas.some(tieneLiberado);
  const juntas = libre && liberado && !conExcepcionEn(lineas);
  return [
    ...(juntas ? ['ambas' as const] : []),
    ...(libre ? ['libre' as const] : []),
    ...(liberado ? ['liberado' as const] : []),
  ];
}

export const lineasPagables = (lineas: readonly Retencion[]): Retencion[] =>
  lineas.filter((linea) => tieneLibre(linea) || tieneLiberado(linea));

export const trasladosPagables = (traslados: readonly ReasignacionPorPagar[]): ReasignacionPorPagar[] =>
  traslados.filter(({ puedePagar }) => puedePagar);

export function pagoVacio(
  lineas: readonly Retencion[],
  traslados: readonly ReasignacionPorPagar[] = [],
): EdicionDePagoDeRetencion {
  const pagables = lineasPagables(lineas);
  return {
    abierta: true,
    lineas: pagables,
    traslados: trasladosPagables(traslados),
    elegidas: traslados.length
      ? trasladosPagables(traslados).map(({ autorizacionId }) => autorizacionId)
      : pagables.map(({ lineaId }) => lineaId),
    partes: opcionesDePartes(pagables)[0] ?? 'libre',
    ...{ cuentaBancariaId: null, medioReal: null, pagador: '', referenciaDelMedio: '', fecha: '' },
    ...{ motivoDeSeparacion: '', comprobanteNumero: '', comprobanteFecha: '' },
  };
}

/**
 * La ventana con lo retenido traído de nuevo, sin borrar lo escrito. Al reintentar siguen marcadas las que lo estaban.
 */
export function conLineasAlDia(
  edicion: EdicionDePagoDeRetencion,
  lineas: readonly Retencion[],
  { conservarMarcas, traslados = [] }: { conservarMarcas: boolean; traslados?: readonly ReasignacionPorPagar[] },
): EdicionDePagoDeRetencion {
  const nueva = pagoVacio(lineas, traslados);
  const { lineas: pagables, elegidas, partes } = nueva;
  const opciones = opcionesDePartes(pagables);
  return {
    ...edicion,
    lineas: pagables,
    traslados: nueva.traslados,
    elegidas: conservarMarcas ? elegidas.filter((id) => edicion.elegidas.includes(id)) : elegidas,
    partes: conservarMarcas && opciones.includes(edicion.partes) ? edicion.partes : partes,
  };
}

const RECIBO = 'Revise que el recibo esté correcto: lo que entregue puede ser difícil de recuperar.';

/** Lo que hay que mirar de lo marcado antes de entregar: los avisos de cada línea y, en un embargo, el recibo. */
export function avisosDeLoElegido(edicion: EdicionDePagoDeRetencion): AvisoDePago[] {
  const { libres, liberadas } = loElegido(edicion);
  const lineas = [...new Set([...libres, ...liberadas])];
  const todos = lineas.flatMap(({ avisos }) => avisos);
  if (lineas.some(esDeEmbargo)) todos.push({ codigo: 'revise_el_recibo', detalle: RECIBO });
  return [...new Map(todos.map((aviso) => [aviso.detalle, aviso])).values()];
}

/** Si cambió lo que se podía pagar entre confirmar y registrar, se dice; sin ver montos no se sabe. */
export function avisoDeMontoDistinto(confirmado: string | null, registrado: string | null): AvisoDePago[] {
  if (confirmado === null || registrado === null || aCentavos(confirmado) === aCentavos(registrado)) return [];
  const detalle =
    `Usted confirmó ${formatearMonto(confirmado)} y se registraron ${formatearMonto(registrado)}, porque cambió lo ` +
    'que se podía pagar. Entregue solo lo registrado; si ya entregó más, recupere la diferencia.';
  return [{ codigo: 'monto_distinto', detalle }];
}

const trasladosElegidos = ({ traslados, elegidas }: EdicionDePagoDeRetencion): ReasignacionPorPagar[] =>
  traslados.filter(({ autorizacionId }) => elegidas.includes(autorizacionId));

function loElegido({ lineas, elegidas, partes }: EdicionDePagoDeRetencion) {
  const marcadas = lineas.filter(({ lineaId }) => elegidas.includes(lineaId));
  return {
    libres: partes === 'liberado' ? [] : marcadas.filter(tieneLibre),
    liberadas: partes === 'libre' ? [] : marcadas.filter(tieneLiberado),
  };
}

export function totalDelPago(edicion: EdicionDePagoDeRetencion): string | null {
  const { libres, liberadas } = loElegido(edicion);
  return sumar([
    ...libres.map((l) => l.sinDisputa.monto),
    ...liberadas.map((l) => l.liberada.monto),
    ...trasladosElegidos(edicion).map(({ porPagar }) => porPagar),
  ]);
}

export const pideExcepcion = (edicion: EdicionDePagoDeRetencion): boolean => conExcepcionEn(loElegido(edicion).libres);

export function erroresDelPago(
  edicion: EdicionDePagoDeRetencion,
  { conBancos, hoy }: { conBancos: boolean; hoy: string },
): Record<string, string> {
  const { libres, liberadas } = loElegido(edicion);
  const { comprobanteNumero: numero, comprobanteFecha: fecha, motivoDeSeparacion: motivo } = edicion;
  const nada = ![libres, liberadas, trasladosElegidos(edicion)].some((elegidos) => elegidos.length);
  const reglas: [string, boolean, string][] = [
    ['elegidas', nada, 'Marque al menos un período para pagar.'],
    ['cuentaBancariaId', conBancos && !edicion.cuentaBancariaId, 'Elija la cuenta de la que sale.'],
    ['medioReal', !conBancos && !edicion.medioReal, 'Indique cómo se entregó el dinero.'],
    ['pagador', !conBancos && !edicion.pagador.trim(), 'Escriba quién entregó el dinero.'],
    ['fecha', edicion.fecha > hoy, 'No puede ser futura.'],
    [
      'motivoDeSeparacion',
      pideExcepcion(edicion) && motivo.trim().length < 10,
      'Explique el motivo (10 letras o más).',
    ],
    ['comprobanteNumero', !numero.trim() && !!fecha, 'Escriba el número o borre la fecha.'],
    ['comprobanteFecha', !!numero.trim() && !fecha, 'Escriba la fecha del comprobante.'],
  ];
  return Object.fromEntries(reglas.filter(([, falla]) => falla).map(([campo, , mensaje]) => [campo, mensaje]));
}

const delMedio = (edicion: EdicionDePagoDeRetencion, conBancos: boolean) =>
  conBancos
    ? { forma: 'transferencia' as const, cuentaBancariaId: edicion.cuentaBancariaId }
    : {
        forma: 'sin_banco' as const,
        medioReal: edicion.medioReal,
        pagador: edicion.pagador.trim(),
        referenciaDelMedio: textoONulo(edicion.referenciaDelMedio),
      };

export function datosDelPago(edicion: EdicionDePagoDeRetencion, conBancos: boolean): DatosDePagoDeRetencion {
  const { libres, liberadas } = loElegido(edicion);
  const numero = edicion.comprobanteNumero.trim();
  return {
    lineaIds: libres.map(({ lineaId }) => lineaId),
    lineaIdsLiberadas: liberadas.map(({ lineaId }) => lineaId),
    ...(edicion.traslados.length
      ? { reasignaciones: trasladosElegidos(edicion).map(({ autorizacionId }) => autorizacionId) }
      : {}),
    ...delMedio(edicion, conBancos),
    fecha: textoONulo(edicion.fecha),
    motivoDeSeparacion: pideExcepcion(edicion) ? edicion.motivoDeSeparacion.trim() : null,
    comprobante: numero ? { numero, fecha: edicion.comprobanteFecha } : null,
  };
}

/** Lo que se confirma antes de pagar. */
export function resumenDelPago(edicion: EdicionDePagoDeRetencion, receptor: string): string {
  const total = totalDelPago(edicion);
  const frase = `Va a pagar ${total === null ? 'lo elegido' : formatearMonto(total)} a ${receptor}.`;
  const liberado = loElegido(edicion).liberadas.length
    ? ['Revise bien antes de confirmar: si hay un error, tendrá que anularlo otra persona.']
    : [];
  return [frase, ...avisosDeLoElegido(edicion).map(({ detalle }) => detalle), ...liberado].join('\n\n');
}
