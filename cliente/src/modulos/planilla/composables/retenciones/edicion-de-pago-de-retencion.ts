/** La ventana de pago: qué partes se pagan, cuánto, cómo salió el dinero y qué falta escribir. */
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDePagoDeRetencion, MedioRealDeRetencion, Retencion } from '../../servicios/retenciones.tipos';
import { sumar } from './grupos-de-retencion';

/** En un pago no van juntas una excepción y algo liberado: se eligen aparte. */
export type PartesPorPagar = 'libre' | 'liberado' | 'ambas';

export interface EdicionDePagoDeRetencion {
  abierta: boolean;
  lineas: Retencion[];
  /** Las líneas que se van a pagar. */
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

export function pagoVacio(lineas: readonly Retencion[]): EdicionDePagoDeRetencion {
  const pagables = lineasPagables(lineas);
  return {
    abierta: true,
    lineas: pagables,
    elegidas: pagables.map(({ lineaId }) => lineaId),
    partes: opcionesDePartes(pagables)[0] ?? 'libre',
    ...{ cuentaBancariaId: null, medioReal: null, pagador: '', referenciaDelMedio: '', fecha: '' },
    ...{ motivoDeSeparacion: '', comprobanteNumero: '', comprobanteFecha: '' },
  };
}

function loElegido({ lineas, elegidas, partes }: EdicionDePagoDeRetencion) {
  const marcadas = lineas.filter(({ lineaId }) => elegidas.includes(lineaId));
  return {
    libres: partes === 'liberado' ? [] : marcadas.filter(tieneLibre),
    liberadas: partes === 'libre' ? [] : marcadas.filter(tieneLiberado),
  };
}

export function totalDelPago(edicion: EdicionDePagoDeRetencion): string | null {
  const { libres, liberadas } = loElegido(edicion);
  return sumar([...libres.map((l) => l.sinDisputa.monto), ...liberadas.map((l) => l.liberada.monto)]);
}

export const pideExcepcion = (edicion: EdicionDePagoDeRetencion): boolean => conExcepcionEn(loElegido(edicion).libres);

export function erroresDelPago(
  edicion: EdicionDePagoDeRetencion,
  { conBancos, hoy }: { conBancos: boolean; hoy: string },
): Record<string, string> {
  const { libres, liberadas } = loElegido(edicion);
  const { comprobanteNumero: numero, comprobanteFecha: fecha, motivoDeSeparacion: motivo } = edicion;
  const reglas: [string, boolean, string][] = [
    ['elegidas', !libres.length && !liberadas.length, 'Marque al menos un período para pagar.'],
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
  return loElegido(edicion).liberadas.length
    ? `${frase} Revise bien antes de confirmar: si hay un error, tendrá que anularlo otra persona.`
    : frase;
}
