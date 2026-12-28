import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import {
  ReintegroDeDescuentoAnulado,
  ReintegroYaCondonado,
  ReintegroYaPagado,
} from '../../../dominio/abonos/errores-de-abono.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';

/**
 * Cuándo un reintegro vigente no se puede anular (decisión 4 de la revisión de PL-8d): el descuento está anulado, se
 * condonó después de registrarlo (lo condonado lo incluyó) o una planilla aprobada ya lo pagó. El cierre del descuento por
 * planilla, abono, a mano o finiquito no lo impide: anular un reintegro no perdona nada.
 * @throws ReintegroDeDescuentoAnulado, ReintegroYaCondonado o ReintegroYaPagado
 */
export async function exigirReintegroAnulable(
  { condonaciones, novedadesDeDescuentos }: DependenciasDeReintegros,
  { descuento, reintegro }: { descuento: DescuentoDto; reintegro: AbonoRegistrado },
): Promise<void> {
  if (descuento.estado === 'anulado') throw new ReintegroDeDescuentoAnulado();
  if (await condonaciones.hayPosteriorA(descuento.id, reintegro.id)) throw new ReintegroYaCondonado();
  const { novedadId } = reintegro;
  if (novedadId !== null && (await novedadesDeDescuentos.laPagoUnaPlanilla(novedadId))) throw new ReintegroYaPagado();
}

/**
 * Lo que queda descontado de más: el saldo negativo, o lo reintegrado de un embargo sin monto total. El saldo de un embargo
 * no se muestra negativo, así que ahí se hace la cuenta.
 */
function deMas(descuento: DescuentoDto, anulado: AbonoRegistrado): number {
  const { clase, montoTotal, descontado, abonado, reintegrado } = descuento;
  if (esEmbargo(clase)) {
    if (montoTotal === null) return anulado.montoCentavos;
    const enCentavos = (monto: string | null) => aCentavos(monto ?? '0');
    const tomado = enCentavos(descontado) + enCentavos(abonado) - enCentavos(reintegrado);
    return Math.max(0, tomado - aCentavos(montoTotal));
  }
  if (descuento.saldo !== null) return Math.max(0, -aCentavos(descuento.saldo));
  return 0;
}

/** Avisa, sin bloquear, que queda dinero del trabajador sin devolver. */
export function avisosDeLoDeMas(descuento: DescuentoDto, anulado: AbonoRegistrado): AvisoDePago[] {
  const centavos = deMas(descuento, anulado);
  if (centavos === 0) return [];
  return [
    {
      codigo: 'cobrado_de_mas_sin_devolver',
      detalle: `Al trabajador se le descontó de más y ese dinero (Q${deCentavos(centavos)}) queda sin devolver. Registre otro reintegro si todavía se le debe.`,
    },
  ];
}
