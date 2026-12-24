/** La hoja del comercio: qué abrir en cada minuto y lo que hay que copiar, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import * as vivo from '../comercio/en-vivo.js';
import { planDelComercio, type PlanDelComercio } from '../comercio/plan.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { cifrasDelGuion, type CifrasDeLaHoja } from './comercio-cifras.js';
import { minutosDelComercio } from './comercio-minutos.js';
import { fechaCorta, quetzales } from './formato.js';
import { usuariosDe, type SeccionDeLaHoja } from './seccion.js';

/** La factura de ejemplo, para copiarla en «Ingreso de facturas» sin inventar nada frente al cliente. */
function compraParaCopiar({ nitDelProveedor }: CifrasDeLaHoja, { dia }: PlanDelComercio): string[] {
  const { codigo, cantidad, serie, numero, autorizacion } = vivo.COMPRA_EN_VIVO;
  const { nombre } = vivo.articuloDe(codigo);
  const { total, aBodega } = vivo.compraEnVivo();
  return [
    `Compra para copiar: proveedor Distribuidora Tamarindo, NIT ${nitDelProveedor}, factura, serie ${serie}, número ${numero}, autorización ${autorizacion}, fecha ${fechaCorta(dia)}.`,
    `Su línea: concepto «Mercadería para la venta», descripción «${nombre}», total ${quetzales(total)}; destino Cuentas por pagar.`,
    `Entrada a bodega: ${cantidad} de ${nombre}, ${quetzales(aBodega)}.`,
  ];
}

function otrasCifras(cifras: CifrasDeLaHoja, plan: PlanDelComercio): string[] {
  const despues = vivo.despuesDelGuion(cifras);
  return [
    `El Kardex se abre desde el ${fechaCorta(plan.fechaDeInicio)}.`,
    ...compraParaCopiar(cifras, plan),
    `Banco: ${quetzales(cifras.banco)}; después del cobro y del pago, ${quetzales(despues.banco)}.`,
    `Dinero guardado sin depositar: ${quetzales(cifras.guardado)}.`,
    `Existencia en bodega: ${quetzales(cifras.existencia)}; al terminar, ${quetzales(despues.existencia)}.`,
    'El banco no es dinero libre: los impuestos del comercio se dejaron fuera de la demo.',
    'Si preguntan por «Pedidos por entregar»: «Es para lo que se cobra hoy y se lleva mañana».',
  ];
}

export async function seccionDelComercio(
  dueno: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
): Promise<SeccionDeLaHoja> {
  const plan = planDelComercio(calendario);
  const cifras = await cifrasDelGuion(dueno, plan);
  const cuenta = CUENTAS_DE_DEMO.find(({ propietario }) => propietario.usuario === DUENO_DEL_COMERCIO)!;
  return {
    titulo: 'Comercio (17 minutos)',
    usuarios: usuariosDe(cuenta),
    minutos: minutosDelComercio(cifras, plan),
    aMano: otrasCifras(cifras, plan),
  };
}
