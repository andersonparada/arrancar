import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import { deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { VentasPorLigar } from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

const MAXIMO_EN_LA_PREGUNTA = 10;

function avisoDelDia({ cuantas, totalCentavos }: NonNullable<VentasPorLigar['delDia']>): string {
  const cuanto =
    totalCentavos === null ? ', algunas de cajas que usted no ve' : ` por Q${deCentavosConMiles(totalCentavos)}`;
  return `Hay ${cuantas} ventas de ese día sin factura${cuanto}. Si esta factura las cubre, no la registre todavía.`;
}

/** Hay ventas anotadas sin factura que pueden ser las de esta factura y nadie contestó. */
export class FacturaDeVentaAnotada extends RecursoDuplicado {
  override readonly codigo = 'factura_de_venta_anotada';

  constructor({ ventas, delDia }: VentasPorLigar) {
    const dia = delDia?.cuantas ? ` ${avisoDelDia(delDia)}` : '';
    const pregunta = ventas.length
      ? 'Puede ser la factura de una venta ya anotada: diga si lo es o si es otra venta.'
      : '';
    super(`${pregunta}${dia}`.trim(), {
      ventas: ventas.slice(0, MAXIMO_EN_LA_PREGUNTA),
      mas: Math.max(ventas.length - MAXIMO_EN_LA_PREGUNTA, 0),
      delDia,
    });
  }
}
