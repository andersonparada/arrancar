/** Los últimos minutos del comercio: el margen y el cierre de la caja. Puro. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import * as vivo from '../comercio/en-vivo.js';
import type { PlanDelComercio } from '../comercio/plan.js';
import type { CifrasDeLaHoja, Producto } from './comercio-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { menu } from './pantallas.js';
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

/** `2 de Q200, 1 de Q50 y 1 de Q5 = Q455.00`. */
function billetesEnTexto(centavos: number): string {
  const partes = vivo
    .desgloseDeBilletes(centavos)
    .map(({ denominacionCentavos, cantidad }) => `${cantidad} de Q${denominacionCentavos / 100}`);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes.join('');
  return `${lista} = ${quetzales(centavos)}`;
}

function minutoDelMargen({ productos }: CifrasDeLaHoja, { fechaDeInicio, dia }: PlanDelComercio): Minuto {
  const cemento = productos.find(({ producto }) => producto.startsWith('Cemento'))!;
  return {
    ...{ minutos: '14–15', usuario: DUENO_DEL_COMERCIO, titulo: 'Qué deja cada producto' },
    pasos: [
      `Abra el ${menu('reportesDeVentas')}, tarjeta «Ventas por producto».`,
      `«Desde»: ${fechaCorta(fechaDeInicio)}. «Hasta»: ${fechaCorta(dia)}. Toque «Ver reporte».`,
    ],
    cifras: [`El cemento deja ${quetzales(aCentavos(cemento.margen))}`, ...productos.map(margenEnTexto)],
  };
}

function minutoDeContar(): Minuto {
  return {
    ...{ minutos: '15–16', usuario: CAJERA_DEL_COMERCIO, titulo: 'Contar y cerrar la caja (ella no ve lo esperado)' },
    pasos: [
      `Abra el ${menu('caja')} y toque «Contar y cerrar el turno».`,
      `Escriba cuántos billetes hay de cada uno: ${billetesEnTexto(vivo.contadoAlCerrar())}. «Motivo de la diferencia»: Vuelto mal dado (se puede dejar vacío).`,
      'Toque «Registrar conteo» y luego «Cerrar turno».',
    ],
    cifras: [`Cuenta ${billetesEnTexto(vivo.contadoAlCerrar())}`],
  };
}

function minutoDelCierre({ dia }: PlanDelComercio): Minuto {
  const esperado = vivo.FONDO_DEL_TURNO + vivo.totalDeLaVenta();
  return {
    ...{ minutos: '16–17', usuario: DUENO_DEL_COMERCIO, titulo: 'Lo que ve el dueño del cierre' },
    pasos: [
      `Abra el ${menu('reportesDeVentas')}, tarjeta «Cierres de caja».`,
      `«Desde» y «Hasta»: ${fechaCorta(dia)}. Toque «Ver reporte».`,
    ],
    cifras: [`Esperado ${quetzales(esperado)}; diferencia -${quetzales(vivo.FALTANTE_AL_CONTAR)}`],
  };
}

export const minutosDeMargenYCierre = (cifras: CifrasDeLaHoja, plan: PlanDelComercio): Minuto[] => [
  minutoDelMargen(cifras, plan),
  minutoDeContar(),
  minutoDelCierre(plan),
];
