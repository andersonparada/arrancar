import { DepositoAnotadoSinMotivo, SinReciboSobreElTope } from './errores-del-tope-del-deposito.js';
import { exigirQueNoSobreUnRecibo, type ReciboMarcado } from './lo-que-no-se-lleva.js';
import type { MedidaDelDeposito } from './tope-del-deposito.js';

/** Lo que llevaba el depósito que se corrige. En centavos. */
export interface AnteriorDelDeposito {
  fecha: string;
  montoSinReciboCentavos: number;
  totalCentavos: number;
  excesoCentavos: number;
  sobreElTopeCentavos: number;
}

/** El dinero guardado medido como si el anterior ya estuviera revertido (CXC-DG-A, precisión al corregir). */
export interface CifrasDeLaCorreccion {
  restoDeSuFechaCentavos: number;
  restoDeHoyCentavos: number;
  /** El menor saldo entre la fecha nueva y hoy. */
  menorHastaHoyCentavos: number;
  /** Solo si la fecha nueva es anterior: el menor entre ella y el día antes del anterior. */
  menorAntesDelAnteriorCentavos: number | null;
  /** El menor entre la fecha del anterior y hoy. */
  menorDesdeElAnteriorCentavos: number;
}

export interface TopesDeLaCorreccion {
  topeCentavos: number;
  /** Hasta dónde llega el total sin que sea un exceso. */
  disponibleCentavos: number;
}

/** Ese dinero ya había salido: el tope y lo disponible no bajan de lo que llevaba el anterior. */
export function topesDeLaCorreccion(cifras: CifrasDeLaCorreccion, anterior: AnteriorDelDeposito): TopesDeLaCorreccion {
  const { restoDeSuFechaCentavos: resto, restoDeHoyCentavos: restoHoy, menorHastaHoyCentavos: menor } = cifras;
  const antes = cifras.menorAntesDelAnteriorCentavos;
  const desde = cifras.menorDesdeElAnteriorCentavos;
  const yaSalio = anterior.totalCentavos - anterior.excesoCentavos;
  const m0 = anterior.montoSinReciboCentavos;
  if (antes === null) {
    return {
      topeCentavos: Math.max(0, m0, Math.min(resto, restoHoy, menor)),
      disponibleCentavos: Math.max(0, menor, yaSalio),
    };
  }
  return {
    topeCentavos: Math.max(0, Math.min(resto, antes, Math.max(m0, Math.min(restoHoy, desde)))),
    disponibleCentavos: Math.max(0, Math.min(antes, Math.max(yaSalio, desde))),
  };
}

export interface CorreccionPorMedir {
  fecha: string;
  montoSinReciboCentavos: number;
  totalCentavos: number;
  motivo?: string | undefined;
  mismosRecibos: boolean;
  /** Los recibos marcados. */
  recibos: readonly ReciboMarcado[];
}

function exigirLoSinRecibo(
  cifras: CifrasDeLaCorreccion,
  anterior: AnteriorDelDeposito,
  nuevo: CorreccionPorMedir,
): void {
  const { topeCentavos } = topesDeLaCorreccion(cifras, anterior);
  const { montoSinReciboCentavos: sinRecibo, fecha, mismosRecibos } = nuevo;
  if (sinRecibo > topeCentavos) {
    throw new SinReciboSobreElTope(fecha, { deSuFechaCentavos: topeCentavos, limitaUnDepositoPosterior: false });
  }
  // Repetir lo que llevaba, con los mismos recibos y sin adelantar la fecha, siempre se admite.
  const repite =
    mismosRecibos && cifras.menorAntesDelAnteriorCentavos === null && sinRecibo === anterior.montoSinReciboCentavos;
  if (!repite) exigirQueNoSobreUnRecibo(Math.min(0, cifras.restoDeSuFechaCentavos), nuevo);
}

/** @throws SinReciboSobreElTope, SinReciboBajoElMinimo, ReciboDeSobra, DepositoAnotadoSinMotivo */
export function medirLaCorreccion(
  cifras: CifrasDeLaCorreccion,
  anterior: AnteriorDelDeposito,
  nuevo: CorreccionPorMedir,
): MedidaDelDeposito {
  exigirLoSinRecibo(cifras, anterior, nuevo);
  const { disponibleCentavos } = topesDeLaCorreccion(cifras, anterior);
  const excesoCentavos = Math.max(0, nuevo.totalCentavos - disponibleCentavos);
  const sobreElTopeCentavos = Math.min(anterior.sobreElTopeCentavos, Math.max(0, nuevo.montoSinReciboCentavos));
  if (excesoCentavos === 0 && sobreElTopeCentavos === 0) {
    return { excesoCentavos, sobreElTopeCentavos, motivoDeExceso: null };
  }
  const motivoDeExceso = nuevo.motivo?.trim() || null;
  if (!motivoDeExceso) throw new DepositoAnotadoSinMotivo(excesoCentavos, sobreElTopeCentavos);
  return { excesoCentavos, sobreElTopeCentavos, motivoDeExceso };
}
