import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import { deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { VentasPorLigar } from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

const MAXIMO_EN_LA_PREGUNTA = 10;

/** Hay ventas anotadas sin factura que pueden ser las de esta factura y nadie contestó. */
export class FacturaDeVentaAnotada extends RecursoDuplicado {
  override readonly codigo = 'factura_de_venta_anotada';

  constructor({ ventas, delDia }: VentasPorLigar) {
    const dia = delDia?.cuantas
      ? ` Hay ${delDia.cuantas} ventas de ese día sin factura por Q${deCentavosConMiles(delDia.totalCentavos)}. Si esta factura las cubre, no la registre todavía.`
      : '';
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
