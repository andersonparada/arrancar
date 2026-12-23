import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaCalculada } from '../../../dominio/calculo-de-lineas.js';
import { estaVencido } from '../../../dominio/descarga-de-venta.js';
import {
  AutorizacionDeLoteVencidoRequerida,
  FaltaMotivoDeLoteVencido,
  LoteVencido,
} from '../../../dominio/errores-de-descarga.js';
import type { LecturasDeInventarios, LoteDeVenta } from '../../puertos/puertos-de-descarga.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';

/** Qué dice la empresa sobre los vencidos y con qué se autorizaría. */
export interface PermisoDeVencidos {
  politica: 'bloquear' | 'autorizar';
  autorizacionId: string | null | undefined;
  motivo: string | null | undefined;
  /** A qué se liga la autorización: la clave de la venta o la línea pendiente. */
  referencia: string;
}

/** El rastro de un lote vencido que salió autorizado. */
export interface VencidoAutorizado {
  autorizadoPor: string;
  motivo: string;
  lotes: { producto: string; codigo: string; fechaDeVencimiento: string }[];
}

export interface PedidoDeRevision {
  operador: Operador;
  cajaId: string;
  fecha: string;
  lineas: readonly Pick<LineaCalculada, 'loteId' | 'descripcion'>[];
  permiso: PermisoDeVencidos;
}

type LoteConProducto = LoteDeVenta & { fechaDeVencimiento: string; producto: string };

/** Se revisa antes de ordenar la salida: un lote vencido nunca queda por descargar. */
export class RevisionDeLotesVencidos {
  constructor(
    private readonly inventarios: LecturasDeInventarios,
    private readonly autorizaciones: AutorizacionesDeVenta,
  ) {}

  /**
   * @returns el rastro si salió algo vencido con autorización; nulo si nada está vencido.
   * @throws LoteVencido si la empresa bloquea.
   * @throws AutorizacionDeLoteVencidoRequerida o FaltaMotivoDeLoteVencido si falta lo que pide `autorizar`.
   * @throws AutorizacionInvalida si la autorización no sirve.
   */
  async revisar(pedido: PedidoDeRevision): Promise<VencidoAutorizado | null> {
    const vencidos = await this.vencidos(pedido);
    const primero = vencidos[0];
    if (!primero) return null;
    const { politica, autorizacionId, motivo, referencia } = pedido.permiso;
    if (politica === 'bloquear') throw new LoteVencido(primero.producto, primero);
    if (!autorizacionId) throw new AutorizacionDeLoteVencidoRequerida(primero.producto, primero.codigo);
    if (!motivo?.trim()) throw new FaltaMotivoDeLoteVencido();
    const consumida = await this.autorizaciones.gastar(pedido.operador, {
      autorizacionId,
      operacion: { accion: 'vender_lote_vencido', cajaId: pedido.cajaId, referencia, montoEnCentavos: null },
    });
    const lotes = vencidos.map(({ producto, codigo, fechaDeVencimiento }) => ({
      producto,
      codigo,
      fechaDeVencimiento,
    }));
    return { autorizadoPor: consumida.autorizadaPor, motivo: motivo.trim(), lotes };
  }

  private async vencidos({ lineas, fecha }: PedidoDeRevision): Promise<LoteConProducto[]> {
    const ids = lineas.flatMap((linea) => (linea.loteId ? [linea.loteId] : []));
    if (ids.length === 0) return [];
    const lotes = await this.inventarios.lotes(ids);
    return lotes
      .filter((lote) => estaVencido(lote.fechaDeVencimiento, fecha))
      .map((lote) => ({
        ...lote,
        fechaDeVencimiento: lote.fechaDeVencimiento!,
        producto: lineas.find((linea) => linea.loteId === lote.id)!.descripcion,
      }));
  }
}
