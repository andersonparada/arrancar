import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import { centavosDelMonto } from '../../../dominio/reglas-de-movimientos.js';
import type { CompraDesdeCaja } from '../../dto/movimiento.dto.js';
import type { DatosDeCompraSinFactura } from '../../puertos/puertos-de-movimientos.js';

const MAXIMO_DE_RENGLONES = 100;

function renglonesDe(compra: CompraDesdeCaja, montoEnCentavos: number): DatosDeCompraSinFactura['renglones'] {
  if (compra.renglones.length === 0 || compra.renglones.length > MAXIMO_DE_RENGLONES) {
    throw new MovimientoInvalido('La compra lleva de 1 a 100 renglones.', 'compra');
  }
  const renglones = compra.renglones.map(({ articuloId, cantidad, costoTotal }) => ({
    articuloId,
    cantidad,
    costoEnCentavos: centavosDelMonto(costoTotal),
  }));
  if (renglones.some(({ costoEnCentavos }) => costoEnCentavos <= 0)) {
    throw new MovimientoInvalido('El costo de cada renglón es mayor que cero.', 'compra');
  }
  const suma = renglones.reduce((total, { costoEnCentavos }) => total + costoEnCentavos, 0);
  if (suma !== montoEnCentavos) {
    throw new MovimientoInvalido('Los costos de los renglones deben sumar el monto del movimiento.', 'monto');
  }
  return renglones;
}

/**
 * Los datos de la orden a Inventarios, revisados: la compra lleva renglones y su suma es el monto que sale de la caja.
 * @throws MovimientoInvalido si faltan datos, un costo no es positivo o la suma no cuadra con el monto.
 */
export function datosDeLaCompra(
  compra: CompraDesdeCaja | null,
  contexto: { movimientoId: string; fecha: string; fotoArchivoId: string | null; montoEnCentavos: number },
): DatosDeCompraSinFactura {
  if (!compra) throw new MovimientoInvalido('Falta el detalle de la compra.', 'compra');
  const proveedorLibre = compra.proveedorLibre.trim();
  if (proveedorLibre === '' || proveedorLibre.length > 150) {
    throw new MovimientoInvalido('Escriba a quién se le compró (hasta 150 caracteres).', 'compra');
  }
  const { movimientoId, fecha, fotoArchivoId, montoEnCentavos } = contexto;
  const renglones = renglonesDe(compra, montoEnCentavos);
  return { movimientoId, fecha, fotoArchivoId, bodegaId: compra.bodegaId, proveedorLibre, renglones };
}
