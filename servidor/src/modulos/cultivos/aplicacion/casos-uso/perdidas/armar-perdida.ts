import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { ParcelaAfectada } from '../../../dominio/datos-de-perdida.js';
import { montoDePerdida } from '../../../dominio/datos-de-perdida.js';
import { MontoSinPermiso, PerdidaInvalida, PerdidaMayorQueElSaldo } from '../../../dominio/errores-de-perdidas.js';
import { escalar } from '../../../dominio/medicion-de-cosecha.js';
import type { SolicitudDePerdida, VistaDePerdidas } from '../../dto/perdida.dto.js';

/** Lo que se da de baja: el monto escrito o el porcentaje del saldo, en centavos y en centésimas de por ciento. */
export interface BajaDePerdida {
  montoCentavos: number;
  porcentajeCentesimas: number | null;
}

/** Exactamente uno de los dos: el porcentaje del costo o el monto, que pide poder ver los costos. */
function exigirPorcentajeOMonto(solicitud: SolicitudDePerdida, vista: VistaDePerdidas): void {
  if ((solicitud.porcentaje === null) === (solicitud.monto === null))
    throw new PerdidaInvalida('Escriba el porcentaje del costo que se pierde, o el monto, pero no los dos.');
  if (solicitud.monto !== null && !vista.verCostos) throw new MontoSinPermiso();
}

/**
 * El monto de la pérdida: el porcentaje del saldo del ciclo o el monto escrito (que pide `costos.ver`), sin pasar del saldo.
 * @throws PerdidaInvalida si no llega exactamente uno de los dos.
 * @throws MontoSinPermiso si escribe el monto sin poder ver los costos.
 * @throws PerdidaMayorQueElSaldo si el ciclo no tiene tanto en proceso; el saldo solo se informa a quien ve costos.
 */
export function bajaDePerdida(entrada: {
  solicitud: SolicitudDePerdida;
  saldoCentavos: number;
  vista: VistaDePerdidas;
}): BajaDePerdida {
  const { solicitud, saldoCentavos, vista } = entrada;
  exigirPorcentajeOMonto(solicitud, vista);
  const porcentajeCentesimas = solicitud.porcentaje === null ? null : Number(escalar(solicitud.porcentaje, 2));
  const montoCentavos =
    porcentajeCentesimas === null
      ? aCentavos(solicitud.monto ?? '0')
      : montoDePerdida({ porcentajeCentesimas, saldoCentavos });
  if (montoCentavos > saldoCentavos || saldoCentavos <= 0)
    throw new PerdidaMayorQueElSaldo(vista.verCostos ? { saldo: deCentavos(Math.max(saldoCentavos, 0)) } : undefined);
  return { montoCentavos, porcentajeCentesimas };
}

/**
 * Las parcelas afectadas, que deben ser del ciclo, con una superficie que no pase de su área sembrada.
 * @throws PerdidaInvalida si una parcela no es del ciclo o la superficie pasa del área sembrada.
 */
export function parcelasAfectadasDe(ciclo: Ciclo, solicitud: SolicitudDePerdida): ParcelaAfectada[] {
  const deLaSiembra = new Map(ciclo.instantanea().parcelas.map((p) => [p.parcelaId, p.areaSembradaCentesimas]));
  return solicitud.parcelas.map(({ parcelaId, superficieM2 }) => {
    const sembrada = deLaSiembra.get(parcelaId);
    if (sembrada === undefined) throw new PerdidaInvalida('Una parcela afectada no es del ciclo.');
    const superficieCentesimas = aCentavos(superficieM2);
    if (superficieCentesimas > sembrada)
      throw new PerdidaInvalida('La superficie afectada de una parcela no puede pasar de su área sembrada.');
    return { parcelaId, superficieCentesimas };
  });
}
