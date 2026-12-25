import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esDelPasado } from '../../../dominio/anulacion-de-venta.js';
import type { MercaderiaDeAnulacion } from '../../../dominio/descarga-de-venta.js';
import {
  accionDeLaDevolucion,
  diceQueNoSeCobro,
  revisarDevolucion,
  type DevolucionPedida,
  type DevolucionRevisada,
} from '../../../dominio/devolucion-de-venta-directa.js';
import type { AnulacionDirectaDeVenta } from '../../puertos/puertos-de-anulacion-directa.js';
import type { EntornoDelCobro } from '../../puertos/puertos-de-cobros.js';
import type { RepositorioDeVentas, VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import { huellaDeAnulacionDirecta } from './huella-de-anulacion-directa.js';

export interface PiezasDeAnulacionDirecta {
  ventas: Pick<RepositorioDeVentas, 'pagosPorAnular'>;
  anulacionDirecta: Pick<AnulacionDirectaDeVenta, 'quienesVendieronOCobraron'>;
  entorno: Pick<EntornoDelCobro, 'bancosActivo'>;
  reloj: Reloj;
}

export interface PedidoDeAnulacionDirecta {
  venta: VentaParaAnular;
  motivo: string;
  mercaderia: MercaderiaDeAnulacion | null;
  devolucion: DevolucionPedida | null | undefined;
  causa?: string | null | undefined;
}

/** Lo que el servidor saca de la solicitud: nunca lo que diga el navegador. */
export interface AnulacionDirectaRevisada {
  devolucion: DevolucionRevisada;
  accion: 'anular_venta' | 'devolver_otro_medio';
  delPasado: boolean;
  hash: string;
  montoEnCentavos: number;
  /** Quienes no deberían autorizarla si hay otra persona que pueda. */
  vetables: string[];
}

export async function prepararAnulacionDirecta(
  piezas: PiezasDeAnulacionDirecta,
  operador: Operador,
  { venta, motivo, mercaderia, devolucion: pedida, causa }: PedidoDeAnulacionDirecta,
): Promise<AnulacionDirectaRevisada> {
  const pagos = await piezas.ventas.pagosPorAnular(venta.id);
  const devolucion = revisarDevolucion(pagos, pedida, await piezas.entorno.bancosActivo(operador));
  const accion = accionDeLaDevolucion(devolucion);
  const delPasado = esDelPasado(venta, pagos, await piezas.reloj.hoy(operador));
  const vetables = diceQueNoSeCobro(devolucion)
    ? await piezas.anulacionDirecta.quienesVendieronOCobraron(venta.id)
    : [];
  return {
    ...{ devolucion, accion, delPasado, vetables, montoEnCentavos: aCentavos(venta.total) },
    hash: huellaDeAnulacionDirecta({ accion, venta, devolucion, motivo, mercaderia, delPasado, causa }),
  };
}
