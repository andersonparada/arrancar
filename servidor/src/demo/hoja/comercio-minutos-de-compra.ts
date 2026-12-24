/** El minuto de la compra: la factura que se copia, su entrada a bodega y el pago de la que ya esperaba. Puro. */
import { DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import * as vivo from '../comercio/en-vivo.js';
import type { PlanDelComercio } from '../comercio/plan.js';
import type { CifrasDeLaHoja } from './comercio-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';

const PROVEEDOR = 'Distribuidora Tamarindo';

/** La factura de ejemplo, para copiarla sin inventar nada frente al cliente. */
function pasosDeLaFactura({ nitDelProveedor }: CifrasDeLaHoja, { dia }: PlanDelComercio): string[] {
  const { codigo, serie, numero, autorizacion } = vivo.COMPRA_EN_VIVO;
  const { total } = vivo.compraEnVivo();
  return [
    `Abra el ${menu('ingresoDeFacturas')} y toque «Registrar factura». El tipo de documento ya viene en factura.`,
    `«Proveedor»: ${PROVEEDOR}. «Destino»: Cuentas por pagar. «Serie»: ${serie}. «Número»: ${numero}. «Fecha de emisión» y «Fecha de recepción»: ${fechaCorta(dia)}.`,
    `«NIT del emisor»: ${nitDelProveedor}. «Autorización de la FEL»: ${autorizacion}.`,
    `En la línea: «Concepto de gasto»: Mercadería para la venta. «Total con IVA»: ${quetzales(total)}. «Descripción»: ${vivo.articuloDe(codigo).nombre}. Marque «Inventario (entra a una bodega)». Toque «Registrar».`,
  ];
}

function pasosDeLaBodega({ dia }: PlanDelComercio): string[] {
  const { codigo, cantidad } = vivo.COMPRA_EN_VIVO;
  const { aBodega } = vivo.compraEnVivo();
  return [
    `Abra el ${menu('porRecibir')}, marque la línea y toque «Recibir lo marcado».`,
    `«Fecha en que llegó»: ${fechaCorta(dia)}. «Bodega que recibe»: Bodega de la tienda. «Artículo»: revise que diga ${vivo.articuloDe(codigo).nombre}. «Cantidad recibida»: ${cantidad}. «Costo que recibe (Q)»: ${quetzales(aBodega)}. Toque «Recibir» y confirme.`,
  ];
}

const pasosDelPago = ({ dia }: PlanDelComercio): string[] => [
  `Abra el ${menu('nuevoPago')}. «Proveedor»: ${PROVEEDOR}. Toque la pestaña «Transferencia o débito».`,
  `«Cuenta bancaria»: Cuenta de la ferretería. «Fecha del pago»: ${fechaCorta(dia)}. «Referencia»: Pago en vivo. Los documentos que se pagan ya traen su «Monto a pagar». Toque «Registrar el pago» y confirme.`,
];

export function minutoDeCompra(cifras: CifrasDeLaHoja, plan: PlanDelComercio): Minuto {
  const { total } = vivo.compraEnVivo();
  const antes = quetzales(cifras.porPagar);
  const despues = quetzales(vivo.despuesDelGuion(cifras).porPagar);
  return {
    ...{ minutos: '11–14', usuario: DUENO_DEL_COMERCIO, titulo: 'Comprar, meter a bodega y pagar' },
    pasos: [...pasosDeLaFactura(cifras, plan), ...pasosDeLaBodega(plan), ...pasosDelPago(plan)],
    cifras: [
      `Por pagar antes: ${antes}`,
      `La compra nueva: ${quetzales(total)}; con ella, ${quetzales(cifras.porPagar + total)}`,
      `El total con la compra nueva no sale en «Nuevo pago»: ella queda «Por completar» y allí sigue ${antes}. El total está en el ${menu('saldosPorProveedor')}`,
      `Se paga la factura lista, ${antes}; queda por pagar ${despues}, la compra nueva`,
    ],
  };
}
