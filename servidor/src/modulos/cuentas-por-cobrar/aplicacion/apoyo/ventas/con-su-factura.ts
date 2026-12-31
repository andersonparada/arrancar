import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import type { FacturaElectronicaDeVentas } from '../../puertos/puertos-de-factura-electronica.js';

/** La venta con lo que se sabe de su factura electrónica; sin certificador queda igual. */
export async function conSuFactura(
  lector: FacturaElectronicaDeVentas,
  operador: Operador,
  venta: VentaDto,
): Promise<VentaDto> {
  const facturaElectronica = await lector.de(operador, venta.id);
  if (facturaElectronica) return { ...venta, facturaElectronica };
  return (await lector.soloQuedaElXml(operador, venta.id)) ? { ...venta, soloQuedaElXml: true } : venta;
}
