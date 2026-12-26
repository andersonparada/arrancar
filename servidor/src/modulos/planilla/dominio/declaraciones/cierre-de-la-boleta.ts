import { deCentavosConMiles } from '../../../core/compartido/dominio/centavos.js';
import {
  BoletaMenorQueLasCuotas,
  MotivoDeLosRecargosRequerido,
  MotivoDelAjusteRequerido,
  RecargosInvalidos,
} from './errores-de-la-boleta.js';

/** Lo que el usuario copia del portal del IGSS, contra lo que el sistema tiene calculado. */
export interface BoletaDelPortal {
  /** Las cuatro cuotas (laboral, patronal, IRTRA e INTECAP). */
  cuotasCentavos: number;
  /** El ajuste estimado; `null` si faltaban planillas y no se estimó. */
  estimadoCentavos: number | null;
  totalCentavos: number;
  recargosCentavos: number;
  /** El redondeo que se acepta (`planilla.igss.tolerancia_de_redondeo`). */
  toleranciaCentavos: number;
  motivo: string | null;
}

export interface CierreDeLaBoleta {
  /** El ajuste a la cuota mínima que se asienta. */
  ajusteCentavos: number;
  /** Lo que la boleta trae de menos que las cuotas, dentro de la tolerancia. */
  redondeoCentavos: number;
  motivo: string | null;
}

/** Un ajuste distinto del estimado (o sin estimado) pide el motivo. */
function exigirMotivo({ estimadoCentavos, toleranciaCentavos, motivo }: BoletaDelPortal, ajuste: number) {
  const limpio = motivo?.trim() || null;
  const distinto = Math.abs(ajuste - (estimadoCentavos ?? 0)) > toleranciaCentavos;
  if (distinto && (limpio?.length ?? 0) < 3) throw new MotivoDelAjusteRequerido();
  return limpio;
}

/**
 * El ajuste es boleta menos recargos menos las cuatro cuotas. Una boleta menor que las cuotas no se presenta, salvo
 * redondeo; un ajuste distinto del estimado pide el motivo. @throws RecargosInvalidos, BoletaMenorQueLasCuotas,
 * MotivoDelAjusteRequerido
 */
export function cerrarLaBoleta(boleta: BoletaDelPortal): CierreDeLaBoleta {
  const { cuotasCentavos, totalCentavos, recargosCentavos, toleranciaCentavos } = boleta;
  if (recargosCentavos < 0 || recargosCentavos > totalCentavos) throw new RecargosInvalidos();
  const diferencia = totalCentavos - recargosCentavos - cuotasCentavos;
  if (diferencia < -toleranciaCentavos) throw new BoletaMenorQueLasCuotas();
  const ajuste = Math.max(0, diferencia);
  const motivo = exigirMotivo(boleta, ajuste);
  return { ajusteCentavos: ajuste, redondeoCentavos: Math.max(0, -diferencia), motivo };
}

/** Lo que se paga: la boleta presentada con los recargos que de verdad se cobraron, que pueden aparecer después. */
export function montoAPagar(declaracion: {
  totalCentavos: number;
  boletaCentavos: number | null;
  recargosCentavos: number;
  recargosAlPagarCentavos: number;
}): { montoCentavos: number; redondeoCentavos: number } {
  const { totalCentavos, boletaCentavos, recargosCentavos, recargosAlPagarCentavos } = declaracion;
  if (recargosAlPagarCentavos < 0) throw new RecargosInvalidos();
  const sinRecargos = boletaCentavos === null ? totalCentavos : boletaCentavos - recargosCentavos;
  return {
    montoCentavos: sinRecargos + recargosAlPagarCentavos,
    redondeoCentavos: Math.max(0, totalCentavos - sinRecargos),
  };
}

/**
 * Recargos distintos de los presentados piden motivo. Devuelve lo que se anota en la auditoría, con las dos cifras, o
 * `null` si no cambiaron. @throws MotivoDeLosRecargosRequerido
 */
export function motivoDeLosRecargos(datos: {
  presentadosCentavos: number;
  pagadosCentavos: number;
  motivo: string | null;
}): string | null {
  const { presentadosCentavos, pagadosCentavos, motivo } = datos;
  if (presentadosCentavos === pagadosCentavos) return null;
  const limpio = motivo?.trim() ?? '';
  if (limpio.length < 3) throw new MotivoDeLosRecargosRequerido();
  const pagados = deCentavosConMiles(pagadosCentavos);
  const presentados = deCentavosConMiles(presentadosCentavos);
  return `Se pagaron recargos de Q ${pagados} y la boleta presentada traía Q ${presentados}: ${limpio}`;
}
