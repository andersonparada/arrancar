import { apiPagos } from '../../servicios/pagos.api';
import { apiRetiros } from '../../servicios/retiros.api';
import type { AvisoDePago, Pago } from '../../servicios/pagos.tipos';
import {
  datosDeCheques,
  datosDePagoSinBanco,
  datosDeReparto,
  datosDeTransferencia,
  type EdicionDePago,
} from './edicion-de-pago';
import { conAyudaDeLoGuardado } from './dinero-guardado';

/** Lo que dejó el pago: los pagos creados (uno por cheque) y los avisos que no bloquean. */
export interface ResultadoDelPago {
  pagos: Pago[];
  avisos: AvisoDePago[];
}

const deUno = (pago: Pago): Pago[] => [pago];

/** Manda el pago por la forma elegida; los montos nunca viajan: el servidor los calcula de los recibos. */
async function pagosCreados(edicion: EdicionDePago, clave: string): Promise<Pago[]> {
  switch (edicion.forma) {
    case 'transferencia':
      return deUno(await apiPagos.transferir(datosDeTransferencia(edicion, clave)));
    case 'cheques':
      return apiPagos.pagarConCheques(datosDeCheques(edicion, clave));
    case 'retiro':
      return deUno(await apiRetiros.repartir(edicion.retiroId, datosDeReparto(edicion, clave)));
    case 'sin_banco':
      return deUno(await apiPagos.pagarSinBanco(datosDePagoSinBanco(edicion, clave)));
    case 'guardado':
      return deUno(
        await conAyudaDeLoGuardado(() => apiPagos.pagarSinBanco(datosDePagoSinBanco(edicion, clave)), 'pago'),
      );
  }
}

/** Paga los recibos elegidos con la clave de este intento. */
export async function enviarElPago(edicion: EdicionDePago, clave: string): Promise<ResultadoDelPago> {
  const pagos = await pagosCreados(edicion, clave);
  return { pagos, avisos: pagos.flatMap((pago) => pago.avisos) };
}
