import { DepositoAnotadoSinMotivo, SinReciboSobreElTope } from './errores-del-tope-del-deposito.js';
import { exigirQueNoSobreUnRecibo, type ReciboMarcado } from './lo-que-no-se-lleva.js';

/** Lo que se lee del dinero guardado para medir un depósito (CXC-DG-A, apartado 4). En centavos. */
export interface CifrasDelDeposito {
  restoDeSuFechaCentavos: number;
  restoDeHoyCentavos: number;
  /** El menor saldo de efectivo entre su fecha y hoy. */
  menorSaldoCentavos: number;
  /** El resto de cada día posterior con un depósito que ya llevó dinero sin recibo. */
  restosPosterioresCentavos: readonly number[];
}

export interface TopesDelDeposito {
  /** Hasta dónde se deposita sin recibo sin dar explicaciones. */
  deHoyCentavos: number;
  /** Hasta dónde llega un depósito anotado tarde, con su motivo. */
  deSuFechaCentavos: number;
  /** Lo menos que puede ser: cero, o el resto de la fecha si es negativo. */
  minimoCentavos: number;
  /** Un depósito posterior ya usó parte del dinero de esa fecha. */
  limitaUnDepositoPosterior: boolean;
}

export function topesDelDeposito(cifras: CifrasDelDeposito): TopesDelDeposito {
  const { restoDeSuFechaCentavos: resto, restoDeHoyCentavos, menorSaldoCentavos } = cifras;
  const deHoy = Math.max(0, Math.min(resto, restoDeHoyCentavos, menorSaldoCentavos));
  const posteriores = cifras.restosPosterioresCentavos.map((otro) => Math.min(resto, otro));
  const conPosteriores = posteriores.length ? Math.min(...posteriores) : resto;
  return {
    deHoyCentavos: deHoy,
    deSuFechaCentavos: Math.max(deHoy, conPosteriores),
    minimoCentavos: Math.min(0, resto),
    limitaUnDepositoPosterior: conPosteriores < resto,
  };
}

export interface DepositoPorMedir {
  fecha: string;
  montoSinReciboCentavos: number;
  totalCentavos: number;
  motivo?: string | undefined;
  /** Los recibos marcados. */
  recibos: readonly ReciboMarcado[];
}

export interface MedidaDelDeposito {
  /** Lo que se depositó de más sobre lo que había guardado. */
  excesoCentavos: number;
  /** Lo que un depósito anotado tarde pasa del tope de hoy; no se suma con el exceso. */
  sobreElTopeCentavos: number;
  motivoDeExceso: string | null;
}

/**
 * Lo sin recibo no pasa del tope de su fecha; puede ser negativo (dinero de los recibos que no va en este depósito)
 * mientras no sobre un recibo entero, y lo que pase de lo guardado se anota con su motivo.
 * @throws SinReciboSobreElTope, SinReciboBajoElMinimo, ReciboDeSobra, DepositoAnotadoSinMotivo
 */
export function medirElDeposito(cifras: CifrasDelDeposito, deposito: DepositoPorMedir): MedidaDelDeposito {
  const topes = topesDelDeposito(cifras);
  const { montoSinReciboCentavos: sinRecibo, totalCentavos, fecha } = deposito;
  if (sinRecibo > topes.deSuFechaCentavos) throw new SinReciboSobreElTope(fecha, topes);
  exigirQueNoSobreUnRecibo(topes.minimoCentavos, deposito);
  const excesoCentavos = Math.max(0, totalCentavos - Math.max(0, cifras.menorSaldoCentavos));
  const sobreElTopeCentavos = Math.max(0, sinRecibo - topes.deHoyCentavos);
  if (excesoCentavos === 0 && sobreElTopeCentavos === 0) {
    return { excesoCentavos, sobreElTopeCentavos, motivoDeExceso: null };
  }
  const motivoDeExceso = deposito.motivo?.trim() || null;
  if (!motivoDeExceso) throw new DepositoAnotadoSinMotivo(excesoCentavos, sobreElTopeCentavos);
  return { excesoCentavos, sobreElTopeCentavos, motivoDeExceso };
}
