/** Los minutos del guion del comercio, cada uno con sus cifras antes y después de lo que se hace en vivo. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import * as vivo from '../comercio/en-vivo.js';
import type { PlanDelComercio } from '../comercio/plan.js';
import type { CifrasDeLaHoja, Producto } from './comercio-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { ELEGIR_MOTIVO } from './motivo.js';
import type { Minuto } from './seccion.js';

/** El margen de un producto después de la venta en vivo, si se vende en ella. */
function margenDespues({ producto, margen }: Producto): number | null {
  const vendido = vivo.VENTA_EN_VIVO.find(({ codigo }) => vivo.articuloDe(codigo).nombre === producto);
  if (!vendido) return null;
  return aCentavos(margen) + vivo.margenDeLaLinea(vivo.articuloDe(vendido.codigo), vendido.cantidad);
}

function margenEnTexto(uno: Producto): string {
  const despues = margenDespues(uno);
  const antes = `${uno.producto}: ${quetzales(aCentavos(uno.margen))}`;
  return despues === null ? antes : `${antes}; después de la venta en vivo, ${quetzales(despues)}`;
}

const ventaEnTexto = vivo.VENTA_EN_VIVO.map(
  ({ codigo, cantidad }) => `${cantidad} de ${vivo.articuloDe(codigo).nombre}`,
).join(' y ');

/** `2 de Q200, 1 de Q50 y 1 de Q5 = Q455.00`. */
function billetesEnTexto(centavos: number): string {
  const partes = vivo
    .desgloseDeBilletes(centavos)
    .map(({ denominacionCentavos, cantidad }) => `${cantidad} de Q${denominacionCentavos / 100}`);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes.join('');
  return `${lista} = ${quetzales(centavos)}`;
}

function deVentas(): Minuto[] {
  const fondo = quetzales(vivo.FONDO_DEL_TURNO);
  const venta = quetzales(vivo.totalDeLaVenta());
  return [
    { minutos: '0–1', usuario: DUENO_DEL_COMERCIO, abrir: 'Inicio' },
    {
      ...{ minutos: '1–6', usuario: CAJERA_DEL_COMERCIO },
      abrir: `Turnos de caja: abrir con ${fondo}. Mostrador: ${ventaEnTexto}, en efectivo, con vuelto. ${ELEGIR_MOTIVO}`,
      cifras: [`Total ${venta}`],
    },
    { minutos: '6–8', usuario: DUENO_DEL_COMERCIO, abrir: 'Kardex del artículo vendido, desde la fecha de abajo' },
  ];
}

function deCobro(cifras: CifrasDeLaHoja): Minuto {
  const { monto, cliente } = vivo.COBRO_EN_VIVO;
  const quedan = quetzales(vivo.despuesDelGuion(cifras).porCobrar);
  return {
    ...{ minutos: '8–11', usuario: DUENO_DEL_COMERCIO, abrir: 'Por cobrar y Antigüedad de saldos; cobrar en «Cobrar»' },
    cifras: [
      `Por cobrar: ${quetzales(cifras.porCobrar)}`,
      ...cifras.deudores.map((uno) => `${uno.clienteNombre}: ${quetzales(aCentavos(uno.porCobrar))}`),
      `Se cobran ${quetzales(monto)} de ${cliente} por transferencia; quedan ${quedan}`,
    ],
  };
}

function deCompra(cifras: CifrasDeLaHoja): Minuto {
  const antes = quetzales(cifras.porPagar);
  const { codigo, cantidad } = vivo.COMPRA_EN_VIVO;
  const { total } = vivo.compraEnVivo();
  const despues = quetzales(vivo.despuesDelGuion(cifras).porPagar);
  return {
    ...{ minutos: '11–14', usuario: DUENO_DEL_COMERCIO },
    abrir:
      'Ingreso de facturas (la compra de abajo), su entrada a bodega y «Nuevo pago» de la factura que ya está lista',
    cifras: [
      `Por pagar antes: ${antes}`,
      `La compra nueva: ${quetzales(total)}; con ella, ${quetzales(cifras.porPagar + total)}`,
      `Al recibirla en bodega: Revise que diga ${vivo.articuloDe(codigo).nombre} y ponga ${cantidad}`,
      `Se paga la factura lista, ${antes}; queda por pagar ${despues}, la compra nueva`,
    ],
  };
}

function deMargenYCierre(cifras: CifrasDeLaHoja, { fechaDeInicio, dia }: PlanDelComercio): Minuto[] {
  const cemento = cifras.productos.find(({ producto }) => producto.startsWith('Cemento'))!;
  const esperado = vivo.FONDO_DEL_TURNO + vivo.totalDeLaVenta();
  return [
    {
      ...{ minutos: '14–16', usuario: DUENO_DEL_COMERCIO },
      abrir: `Ventas por producto, del ${fechaCorta(fechaDeInicio)} al ${fechaCorta(dia)}`,
      cifras: [`El cemento deja ${quetzales(aCentavos(cemento.margen))}`, ...cifras.productos.map(margenEnTexto)],
    },
    {
      ...{
        minutos: '16–17',
        usuario: CAJERA_DEL_COMERCIO,
        abrir: 'Caja: contar y cerrar el turno (ella no ve lo esperado)',
      },
      cifras: [`Cuenta ${billetesEnTexto(vivo.contadoAlCerrar())}`],
    },
    {
      ...{ minutos: '16–17', usuario: DUENO_DEL_COMERCIO, abrir: 'Cierres de caja' },
      cifras: [`Esperado ${quetzales(esperado)}; diferencia -${quetzales(vivo.FALTANTE_AL_CONTAR)}`],
    },
  ];
}

export const minutosDelComercio = (cifras: CifrasDeLaHoja, plan: PlanDelComercio): Minuto[] => [
  ...deVentas(),
  deCobro(cifras),
  deCompra(cifras),
  ...deMargenYCierre(cifras, plan),
];
