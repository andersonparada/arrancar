import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PendienteSinCartera, SinAclararDeCartera } from '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { LibroSinCartera, PedidoDeBaja } from '../aplicacion/puertos/puertos-sin-cartera.js';

/** La bandeja «Por cobrar sin cartera» habla con Libro de ventas por el mediador: este módulo no importa nada del otro. */
export class LibroSinCarteraEnMediador implements LibroSinCartera {
  pendientes(operador: Operador): Promise<PendienteSinCartera[]> {
    return mediador.enviar(operador, 'libro-de-ventas.por_cobrar_sin_cartera', {});
  }

  sinAclarar(operador: Operador): Promise<SinAclararDeCartera> {
    return mediador.enviar(operador, 'libro-de-ventas.sin_aclarar', {});
  }

  darDeBaja(operador: Operador, pedido: PedidoDeBaja): Promise<PendienteSinCartera> {
    return mediador.enviar(operador, 'libro-de-ventas.dar_baja_sin_cartera', pedido);
  }
}
