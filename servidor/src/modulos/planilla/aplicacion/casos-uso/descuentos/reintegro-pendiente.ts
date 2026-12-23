import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esCondonable } from '../../../dominio/datos-de-descuento.js';
import { ReintegroPorPagarPendiente } from '../../../dominio/errores-de-reintegro-pendiente.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';

export const hayReintegroPorPagar = (descuento: Pick<DescuentoDto, 'reintegradoPorPagar'>): boolean =>
  aCentavos(descuento.reintegradoPorPagar ?? '0') > 0;

/**
 * Terminar a mano con un reintegro por pagar (§37.23, punto 10): un anticipo o una deuda con el patrono no se termina; los
 * demás sí, con el aviso (el monto, solo para quien ve montos), y el reintegro se puede pagar después.
 * @throws ReintegroPorPagarPendiente
 */
export function revisarReintegroAlTerminar(antes: DescuentoDto, vista: VistaDeDescuentos): AvisoDePago[] {
  if (!hayReintegroPorPagar(antes)) return [];
  if (esCondonable(antes.clase)) throw new ReintegroPorPagarPendiente();
  const monto = vista.verMontos ? ` de Q${antes.reintegradoPorPagar}` : '';
  return [{ codigo: 'queda_reintegro_por_pagar', detalle: `Queda un reintegro por pagar${monto}.` }];
}
