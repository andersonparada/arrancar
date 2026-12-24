import type { CifrasDelDeposito } from '../../../dominio/cobros/tope-del-deposito.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';

/** Lee del dinero guardado lo que hace falta para medir un depósito de esa fecha. */
export async function cifrasDelDeposito(
  dinero: DineroGuardado,
  fecha: string,
  hoy: string,
): Promise<CifrasDelDeposito> {
  return {
    restoDeSuFechaCentavos: await dinero.restoAl(fecha),
    restoDeHoyCentavos: await dinero.restoAl(hoy),
    menorSaldoCentavos: await dinero.menorSaldo(fecha, hoy),
    restosPosterioresCentavos: await dinero.restosDeDepositosPosteriores(fecha),
  };
}
