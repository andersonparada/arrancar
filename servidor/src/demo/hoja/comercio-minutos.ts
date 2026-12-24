/** Los minutos del guion del comercio, cada uno con sus cifras antes y después de lo que se hace en vivo. Puro. */
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import * as vivo from '../comercio/en-vivo.js';
import type { PlanDelComercio } from '../comercio/plan.js';
import type { CifrasDeLaHoja } from './comercio-cifras.js';
import { minutoDeCompra } from './comercio-minutos-de-compra.js';
import { minutosDeMargenYCierre } from './comercio-minutos-de-cierre.js';
import { fechaCorta, quetzales } from './formato.js';
import { ELEGIR_MOTIVO } from './motivo.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';

const ventaEnTexto = vivo.VENTA_EN_VIVO.map(
  ({ codigo, cantidad }) => `${vivo.articuloDe(codigo).nombre}, ${cantidad}`,
).join(' y ');

const BILLETE_DE_CIEN = 10_000;

function minutoDeLaVenta(): Minuto {
  const fondo = quetzales(vivo.FONDO_DEL_TURNO);
  const total = vivo.totalDeLaVenta();
  const recibe = Math.ceil(total / BILLETE_DE_CIEN) * BILLETE_DE_CIEN;
  return {
    ...{ minutos: '1–6', usuario: CAJERA_DEL_COMERCIO, titulo: 'Abrir la caja y vender' },
    pasos: [
      `Abra el ${menu('turnos')} y toque «Abrir turno». «Caja»: Caja del mostrador; «Fondo inicial»: ${fondo}; toque «Abrir turno».`,
      `Abra el ${menu('mostrador')}. «Caja»: Caja del mostrador; «Forma de venta»: Mostrador.`,
      `Toque estos productos y ponga la cantidad: ${ventaEnTexto}. Toque «Cobrar».`,
      ELEGIR_MOTIVO,
      `En «Medio de pago» deje efectivo; en «Recibe (Q)» escriba ${quetzales(recibe)} y toque «Cobrar».`,
    ],
    cifras: [`Total ${quetzales(total)}; vuelto ${quetzales(recibe - total)}`],
  };
}

function minutoDelKardex({ fechaDeInicio }: PlanDelComercio): Minuto {
  const [primero] = vivo.VENTA_EN_VIVO;
  return {
    ...{ minutos: '6–8', usuario: DUENO_DEL_COMERCIO, titulo: 'El Kardex de lo que se vendió' },
    pasos: [
      `Abra el ${menu('existencias')} y toque la tarjeta ${vivo.articuloDe(primero!.codigo).nombre}.`,
      `En el Kardex, en «Desde» ponga ${fechaCorta(fechaDeInicio)}.`,
    ],
  };
}

function minutoDeCobro(cifras: CifrasDeLaHoja): Minuto {
  const { monto, cliente } = vivo.COBRO_EN_VIVO;
  const quedan = quetzales(vivo.despuesDelGuion(cifras).porCobrar);
  return {
    ...{ minutos: '8–11', usuario: DUENO_DEL_COMERCIO, titulo: 'Quién debe, y cobrarle a uno' },
    pasos: [
      `Abra el ${menu('porCobrar')}; después ${menu('saldosPorCliente')} (cuánto debe cada uno) y ${menu('antiguedad')}; toque «Ver reporte» si no sale solo.`,
      `Abra el ${menu('cobrar')}. «Cliente que pagó»: ${cliente}. «Monto recibido»: ${quetzales(monto)}. «Medio»: «Transferencia». «Cuenta donde se depositó»: Cuenta de la ferretería.`,
      'Toque «Repartir desde la más vieja» (sin eso lo toma como anticipo y lo rechaza) y luego «Registrar el cobro»; confirme en la ventana que se abre.',
    ],
    cifras: [
      `Por cobrar: ${quetzales(cifras.porCobrar)}`,
      ...cifras.deudores.map((uno) => `${uno.clienteNombre}: ${quetzales(aCentavos(uno.porCobrar))}`),
      `Se cobran ${quetzales(monto)} de ${cliente} por transferencia; quedan ${quedan}`,
    ],
  };
}

export const minutosDelComercio = (cifras: CifrasDeLaHoja, plan: PlanDelComercio): Minuto[] => [
  {
    ...{ minutos: '0–1', usuario: DUENO_DEL_COMERCIO, titulo: 'La portada' },
    pasos: ['Entre a la aplicación con ese usuario y quédese en «Inicio».'],
  },
  minutoDeLaVenta(),
  minutoDelKardex(plan),
  minutoDeCobro(cifras),
  minutoDeCompra(cifras, plan),
  ...minutosDeMargenYCierre(cifras, plan),
];
