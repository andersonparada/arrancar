import { PrecioDeReferenciaFaltante, SubproductoImportanteTrasCierre } from '../../../dominio/errores-de-cosechas.js';
import { valorNetoEnCentavos, type ProductoParaRepartir } from '../../../dominio/reparto-conjunto.js';
import type { CosechaCosteada } from './costear-cosecha.js';
import type { TrasElCierre } from './tras-el-cierre.js';

/**
 * El costo de un subproducto que llega con el ciclo cerrado: no toca el costo del ciclo (ya se repartió al cerrar).
 * - `costo_cero`: entra con costo 0, solo si es de poca importancia (NIIF para las Pymes 13.10); la utilidad sale en la venta.
 * - `otros_ingresos`: entra a su valor neto realizable, sin tope de saldo, y Contabilidad acredita la cuenta configurada.
 * @throws SubproductoImportanteTrasCierre si con `costo_cero` el subproducto pasa del umbral.
 * @throws PrecioDeReferenciaFaltante si con `otros_ingresos` algún subproducto no tiene precio de referencia.
 */
export function costearTrasElCierre(entrada: {
  productos: readonly ProductoParaRepartir[];
  trasCierre: TrasElCierre;
  importante: boolean;
  umbral: number;
}): CosechaCosteada {
  const { productos, trasCierre, importante, umbral } = entrada;
  if (trasCierre.modo === 'costo_cero') return aCostoCero(productos, { importante, umbral });
  return {
    ...SIN_AVISOS,
    valuacion: 'otros_ingresos',
    costosCentavos: productos.map(valorNetoDelRenglon),
    subproductoImportante: importante,
    cuentaDeOtrosIngresosId: trasCierre.cuentaDeOtrosIngresosId,
  };
}

const SIN_AVISOS = { subproductoSinSaldo: false, sinProduccionEsperada: false, coproductoSinProduccionEsperada: false };

function aCostoCero(
  productos: readonly ProductoParaRepartir[],
  { importante, umbral }: { importante: boolean; umbral: number },
): CosechaCosteada {
  if (importante) throw new SubproductoImportanteTrasCierre(umbral);
  return {
    ...SIN_AVISOS,
    valuacion: 'costo',
    costosCentavos: productos.map(() => 0),
    subproductoImportante: false,
    cuentaDeOtrosIngresosId: null,
  };
}

function valorNetoDelRenglon(producto: ProductoParaRepartir): number {
  if (producto.precioMicro === null)
    throw new PrecioDeReferenciaFaltante('Un subproducto de un ciclo cerrado necesita su precio de referencia.');
  return Number(valorNetoEnCentavos({ ...producto, precioMicro: producto.precioMicro }));
}
