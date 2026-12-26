import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  DeclaracionDeIgss,
  EstadoDeDeclaracion,
  EstadoDelPagoDeIsr,
  PagoDeIsrRetenido,
  ResumenDelMes,
} from '../../dominio/declaraciones/datos-de-declaracion.js';
import {
  avisoDeCuotaMinimaIncompleta,
  avisosDelResumen,
  type AvisoDeDeclaracion,
} from '../../dominio/declaraciones/avisos-de-declaracion.js';
import type { EstimadoDelMes } from '../casos-uso/declaraciones/estimador-de-la-cuota-minima.js';
import { proyectarCuotaMinima, type CuotaMinimaDto } from './cuota-minima.dto.js';
import { montoAPagar } from '../../dominio/declaraciones/cierre-de-la-boleta.js';
import { totalDeCuotas } from '../../dominio/declaraciones/reglas-de-declaracion.js';
import type { VistaDeMontos } from './planilla.dto.js';

/** La declaración del IGSS tal como la ve la pantalla. El dinero va como texto, o `null` sin ver montos. */
export interface DeclaracionDto {
  id: string;
  mes: string;
  estado: EstadoDeDeclaracion;
  /** Sin cifras por alcance parcial (PL-10d): dinero, conteos y textos libres salen en `null`. */
  cifrasOcultas: boolean;
  trabajadores: number | null;
  base: string | null;
  laboral: string | null;
  patronal: string | null;
  irtra: string | null;
  intecap: string | null;
  total: string | null;
  /** El estimado de la cuota mínima; `null` sin montos o si faltaban planillas del mes (PL-IGSS-MIN). */
  ajusteEstimado: string | null;
  ajusteMaximo: string | null;
  /** El ajuste que dice el portal, desde que se presenta. */
  ajuste: string | null;
  totalDeLaBoleta: string | null;
  recargos: string | null;
  recargosPagados: string | null;
  /** Lo que salió del banco: la boleta con los recargos que de verdad se cobraron; `null` si no se ha pagado. */
  totalPagado: string | null;
  /** Lo que la boleta trae de menos que las cuotas y su ajuste (redondeo del portal); `null` si no trae. */
  redondeoAFavor: string | null;
  motivoDelAjuste: string | null;
  numeroDePlanillaIgss: string | null;
  fechaDePresentacion: string | null;
  pagoMovimientoId: string | null;
  fechaDePago: string | null;
  observaciones: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  /** Personas declaradas cuya relación empezó en el mes; `null` en una declaración anulada. */
  altas: number | null;
  /** Personas declaradas cuya relación terminó en el mes; `null` en una declaración anulada. */
  bajas: number | null;
  avisos: AvisoDeDeclaracion[];
}

/**
 * Las cifras de un mes que todavía no termina, solo para verlas: no hay declaración, ni id, ni estado, y el mes no se
 * bloquea. Preparar de verdad exige el mes cerrado.
 */
export interface VistaPreviaDeDeclaracionDto {
  vistaPrevia: true;
  mes: string;
  trabajadores: number;
  base: string | null;
  laboral: string | null;
  patronal: string | null;
  irtra: string | null;
  intecap: string | null;
  total: string | null;
  altas: number;
  bajas: number;
  avisos: AvisoDeDeclaracion[];
  /** El estimado parcial de la cuota mínima con lo aprobado hasta hoy. */
  cuotaMinima: CuotaMinimaDto;
}

/** El pago del ISR retenido de un mes. */
export interface PagoDeIsrDto {
  id: string;
  mes: string;
  monto: string | null;
  fecha: string;
  movimientoId: string | null;
  cifrasOcultas: boolean;
  estado: EstadoDelPagoDeIsr;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDeDeclaracion[];
}

/** El ISR retenido de un mes y, si ya se pagó, su pago. */
export interface IsrDelMesDto {
  mes: string;
  retenido: string | null;
  cifrasOcultas: boolean;
  pago: PagoDeIsrDto | null;
  /** Si lo pagado ya no es lo retenido (`isr_pagado_de_mas` o `_de_menos`) o si en otro mes se pagó de más. */
  avisos: AvisoDeDeclaracion[];
}

const texto = (centavos: number, vista: VistaDeMontos): string | null =>
  vista.verMontos ? deCentavos(centavos) : null;

const textoONulo = (centavos: number | null, vista: VistaDeMontos): string | null =>
  centavos === null ? null : texto(centavos, vista);

/** Lo pagado y el redondeo del portal, con la misma cuenta que hace la nota de débito. */
function cifrasDeLaBoleta(declaracion: DeclaracionDeIgss, vista: VistaDeMontos) {
  const { boletaCentavos, recargosPagadosCentavos: pagados } = declaracion;
  if (boletaCentavos === null) return { totalPagado: null, redondeoAFavor: null };
  const recargosAlPagarCentavos = pagados ?? declaracion.recargosCentavos;
  const { montoCentavos, redondeoCentavos } = montoAPagar({ ...declaracion, recargosAlPagarCentavos });
  return {
    totalPagado: pagados === null ? null : texto(montoCentavos, vista),
    redondeoAFavor: redondeoCentavos > 0 ? texto(redondeoCentavos, vista) : null,
  };
}

/** Los dineros de la cuota mínima de una declaración. */
function cifrasDelAjuste(declaracion: DeclaracionDeIgss, vista: VistaDeMontos) {
  return {
    ajusteEstimado: textoONulo(declaracion.ajusteEstimadoCentavos, vista),
    ajusteMaximo: textoONulo(declaracion.ajusteMaximoCentavos, vista),
    ajuste: texto(declaracion.ajusteCentavos, vista),
    totalDeLaBoleta: textoONulo(declaracion.boletaCentavos, vista),
    recargos: texto(declaracion.recargosCentavos, vista),
    recargosPagados: textoONulo(declaracion.recargosPagadosCentavos, vista),
    ...cifrasDeLaBoleta(declaracion, vista),
  };
}

/** Los campos propios de la declaración que no son dinero. */
function sinDineroDelAjuste<
  Resto extends {
    ajusteEstimadoCentavos: unknown;
    ajusteMaximoCentavos: unknown;
    ajusteCentavos: unknown;
    ajusteDeProduccionCentavos: unknown;
    boletaCentavos: unknown;
    recargosCentavos: unknown;
    recargosPagadosCentavos: unknown;
  },
>(resto: Resto) {
  const { ajusteEstimadoCentavos, ajusteMaximoCentavos, ajusteCentavos, ...otros } = resto;
  const { ajusteDeProduccionCentavos, boletaCentavos, recargosCentavos, recargosPagadosCentavos, ...datos } = otros;
  return datos;
}

/**
 * El único lugar donde se decide qué dinero de una declaración ve cada quien: sin `montos.ver`, sale en `null`. Con el
 * resumen del mes lleva las altas, las bajas y los avisos de revisión.
 */
export function proyectarDeclaracion(
  declaracion: DeclaracionDeIgss,
  datos: { vista: VistaDeMontos; resumen: ResumenDelMes | null },
): DeclaracionDto {
  const { vista, resumen } = datos;
  const { baseCentavos, laboralCentavos, patronalCentavos, irtraCentavos, intecapCentavos, totalCentavos, ...resto } =
    declaracion;
  return {
    ...sinDineroDelAjuste(resto),
    ...cifrasDelAjuste(declaracion, vista),
    cifrasOcultas: false,
    base: texto(baseCentavos, vista),
    laboral: texto(laboralCentavos, vista),
    patronal: texto(patronalCentavos, vista),
    irtra: texto(irtraCentavos, vista),
    intecap: texto(intecapCentavos, vista),
    total: texto(totalCentavos, vista),
    altas: resumen?.altas ?? null,
    bajas: resumen?.bajas ?? null,
    avisos: resumen ? [...avisosDelResumen(resumen), ...avisoDeCuotaMinimaIncompleta(declaracion)] : [],
  };
}

/** Las cifras del mes en curso, con el mismo cuidado de los montos que la declaración. */
export function proyectarVistaPrevia(
  mes: string,
  datos: { vista: VistaDeMontos; resumen: ResumenDelMes; estimado: EstimadoDelMes },
): VistaPreviaDeDeclaracionDto {
  const { vista, resumen, estimado } = datos;
  return {
    vistaPrevia: true,
    mes,
    trabajadores: resumen.trabajadores,
    base: texto(resumen.baseCentavos, vista),
    laboral: texto(resumen.laboralCentavos, vista),
    patronal: texto(resumen.patronalCentavos, vista),
    irtra: texto(resumen.irtraCentavos, vista),
    intecap: texto(resumen.intecapCentavos, vista),
    total: texto(totalDeCuotas(resumen), vista),
    altas: resumen.altas,
    bajas: resumen.bajas,
    avisos: avisosDelResumen(resumen),
    cuotaMinima: proyectarCuotaMinima(estimado.personas, { vista, completo: estimado.completo, parcial: true }),
  };
}

export function proyectarPagoDeIsr(
  pago: PagoDeIsrRetenido,
  datos: { vista: VistaDeMontos; avisos?: AvisoDeDeclaracion[] },
): PagoDeIsrDto {
  const { montoCentavos, ...resto } = pago;
  const monto = texto(montoCentavos, datos.vista);
  return { ...resto, monto, cifrasOcultas: false, avisos: datos.avisos ?? [] };
}
