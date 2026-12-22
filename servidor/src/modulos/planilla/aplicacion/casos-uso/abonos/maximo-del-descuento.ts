import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { maximoAReintegrar } from '../../../dominio/abonos/reintegro.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';

/** Lo más que se puede reintegrar de un descuento, sin contar el reintegro por pagar `propioCentavos` que se va a pagar. */
export function maximoDe(antes: DescuentoDto, propioCentavos = 0): number {
  return maximoAReintegrar({
    estado: antes.estado,
    descontadoCentavos: aCentavos(antes.descontado ?? '0'),
    reintegradoCentavos: aCentavos(antes.reintegrado ?? '0'),
    porPagarCentavos: aCentavos(antes.reintegradoPorPagar ?? '0') - propioCentavos,
    saldoCentavos: antes.saldo === null ? null : aCentavos(antes.saldo),
  });
}

/**
 * Lo más que se puede pagar de un reintegro ya registrado: siempre se puede pagar después de terminar el descuento, así
 * que su tope es lo descontado menos lo ya reintegrado y no el saldo a favor (§37.23, punto 10).
 */
export const maximoAPagar = (antes: DescuentoDto, propioCentavos: number): number =>
  maximoDe(antes.estado === 'terminado' ? { ...antes, estado: 'vigente' } : antes, propioCentavos);
