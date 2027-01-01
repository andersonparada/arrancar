import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import { deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { VentasPorLigar } from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

const MAXIMO_EN_LA_PREGUNTA = 10;

export const CODIGO_DE_LA_PREGUNTA = 'factura_de_venta_anotada';

/** Sin el monto cuando hay ventas de cajas que quien registra no ve (VCJ-9). */
function avisoDelDia({ dia, cuantas, totalCentavos }: NonNullable<VentasPorLigar['delDia']>): string {
  // Se dice la fecha: puede ser un día anterior al de la factura.
  const fecha = dia.split('-').reverse().join('/');
  const una = cuantas === 1;
  const ventas = una ? '1 venta' : `${cuantas} ventas`;
  const siLasCubre = `Si esta factura ${una ? 'la' : 'las'} cubre, no la registre`;
  if (totalCentavos === null) {
    const deOtras = una ? 'de una caja que usted no ve' : 'algunas de cajas que usted no ve';
    return (
      `Hay ${ventas} del ${fecha} sin factura, ${deOtras}. ${siLasCubre}: ` +
      `pida que lo haga alguien que vea ${una ? 'esa caja' : 'esas cajas'}.`
    );
  }
  const monto = deCentavosConMiles(totalCentavos);
  return `Hay ${ventas} del ${fecha} sin factura por Q${monto}. ${siLasCubre} todavía.`;
}

/** Hay ventas anotadas sin factura que pueden ser las de esta factura y nadie contestó. */
export class FacturaDeVentaAnotada extends RecursoDuplicado {
  override readonly codigo = CODIGO_DE_LA_PREGUNTA;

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
