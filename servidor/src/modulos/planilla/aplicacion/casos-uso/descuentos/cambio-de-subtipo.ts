import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { CambioDeSubtipoConDanos, CambioDeSubtipoConMonto } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import type { DescuentoDto, SolicitudDeDescuento } from '../../dto/descuento.dto.js';

/** ¿La corrección cambia de qué es la deuda con el patrono? */
export const cambiaElSubtipo = (antes: DescuentoDto, solicitud: SolicitudDeDescuento): boolean =>
  antes.clase === 'deuda_con_el_patrono' &&
  !!antes.subtipoDeDeuda &&
  (solicitud.subtipoDeDeuda ?? null) !== antes.subtipoDeDeuda;

const mismoMonto = (antes: DescuentoDto, solicitud: SolicitudDeDescuento): boolean =>
  !!antes.montoTotal && !!solicitud.montoTotal && aCentavos(antes.montoTotal) === aCentavos(solicitud.montoTotal);

/**
 * El subtipo de una deuda con el patrono no cambia desde ni hacia `danos`: la constancia prueba otra causa (CT art. 61) y la
 * contabilidad es distinta. Entre préstamo y tienda o comisariato se permite, sin cambiar el monto en la misma corrección y
 * con su motivo; no tiene efecto contable.
 * @returns el aviso de conciliar la cuenta, si el subtipo cambia.
 * @throws CambioDeSubtipoConDanos, CambioDeSubtipoConMonto o DescuentoInvalido si falta el motivo.
 */
export function exigirCambioDeSubtipo(
  antes: DescuentoDto,
  solicitud: SolicitudDeDescuento,
  motivo: string | null | undefined,
): AvisoDePago[] {
  if (!cambiaElSubtipo(antes, solicitud)) return [];
  if (antes.subtipoDeDeuda === 'danos' || solicitud.subtipoDeDeuda === 'danos') throw new CambioDeSubtipoConDanos();
  if (!mismoMonto(antes, solicitud)) throw new CambioDeSubtipoConMonto();
  if (motivoValido(motivo ?? '') === null) {
    throw new DescuentoInvalido('Cambiar de qué es la deuda pide el motivo (de 10 a 300 caracteres).');
  }
  return [
    {
      codigo: 'subtipo_de_deuda_cambiado',
      detalle: 'Cambió de qué es la deuda: no hace partida. Concilie la cuenta con su contador.',
    },
  ];
}
