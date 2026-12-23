import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cantidadEnDiezmilesimas } from '../../../dominio/importes-de-venta.js';
import { estaVencido, type LineaPorDescargar } from '../../../dominio/descarga-de-venta.js';
import {
  AutorizacionDeLoteVencidoRequerida,
  FaltaMotivoDeLoteVencido,
  LoteVencido,
  LoteVencidoInsuficiente,
} from '../../../dominio/errores-de-descarga.js';
import {
  cantidadCanonica,
  cantidadPorLote,
  textoDelMotivo,
  type MotivoDeVencido,
} from '../../../dominio/lotes-vencidos.js';
import type { LecturasDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import { hashDeLotesVencidos } from './hashes-de-venta.js';

/** Qué dice la empresa sobre los vencidos y con qué se autorizaría. */
export interface PermisoDeVencidos {
  politica: 'bloquear' | 'autorizar';
  autorizacionId: string | null | undefined;
  motivo: MotivoDeVencido | null | undefined;
  motivoTexto?: string | null;
  /** A qué se liga la autorización: la clave de la venta, el pedido que se entrega o la línea pendiente. */
  referencia: string;
  clienteId: string | null;
  vendidoPor: string;
}

/** Un lote vencido de la operación, con lo que pide de él. */
export interface LoteVencidoDeLaOperacion {
  loteId: string;
  producto: string;
  codigo: string;
  fechaDeVencimiento: string;
  cantidad: string;
  unidad: string;
}

/** Lo vencido de una operación y el total de las líneas que lo llevan: lo que se autoriza. */
export interface DetalleDeVencidos {
  lotes: LoteVencidoDeLaOperacion[];
  montoEnCentavos: number;
}

/** El rastro de lo vencido que salió autorizado. */
export interface VencidoAutorizado {
  autorizadoPor: string;
  vendidoPor: string;
  motivo: string;
  lotes: Omit<LoteVencidoDeLaOperacion, 'loteId'>[];
}

export interface LotesPorRevisar {
  bodegaId: string;
  fecha: string;
  lineas: readonly LineaPorDescargar[];
}

export interface PedidoDeRevision extends LotesPorRevisar {
  operador: Operador;
  cajaId: string;
  permiso: PermisoDeVencidos;
}

/** El total de las líneas pedidas que llevan un lote de esos; una línea repartida cuenta una sola vez. */
function montoDe(lineas: readonly LineaPorDescargar[], loteIds: ReadonlySet<string>): number {
  const totales = new Map(lineas.filter((l) => l.loteId && loteIds.has(l.loteId)).map((l) => [l.orden, l.total]));
  return [...totales.values()].reduce((suma, total) => suma + aCentavos(total), 0);
}

/** Se revisa antes de ordenar la salida: un lote vencido sale completo o no sale, y nunca queda por descargar. */
export class RevisionDeLotesVencidos {
  constructor(
    private readonly inventarios: LecturasDeInventarios,
    private readonly autorizaciones: AutorizacionesDeVenta,
  ) {}

  /**
   * @returns lo que se autorizaría; nulo si nada está vencido.
   * @throws LoteVencidoInsuficiente si de un lote vencido hay menos de lo que se pide.
   */
  async detalle(revision: LotesPorRevisar): Promise<DetalleDeVencidos | null> {
    const vencidos = await this.vencidos(revision);
    if (vencidos.length === 0) return null;
    const lotes = await this.conExistencia(revision, vencidos);
    const ids = new Set(lotes.map((lote) => lote.loteId));
    return { lotes, montoEnCentavos: montoDe(revision.lineas, ids) };
  }

  /**
   * @returns el rastro si salió algo vencido con autorización; nulo si nada está vencido.
   * @throws LoteVencido si la empresa bloquea.
   * @throws LoteVencidoInsuficiente, AutorizacionDeLoteVencidoRequerida o FaltaMotivoDeLoteVencido.
   * @throws AutorizacionInvalida si la autorización no sirve para exactamente esto.
   */
  async revisar(pedido: PedidoDeRevision): Promise<VencidoAutorizado | null> {
    const vencidos = await this.vencidos(pedido);
    const [primero] = vencidos;
    if (!primero) return null;
    const { permiso } = pedido;
    if (permiso.politica === 'bloquear') throw new LoteVencido(primero.producto, primero);
    const detalle = (await this.detalle(pedido))!;
    const autorizadoPor = await this.gastar(pedido, detalle);
    const lotes = detalle.lotes.map(({ loteId: _lote, ...resto }) => resto);
    const motivo = textoDelMotivo(permiso.motivo, permiso.motivoTexto)!;
    return { autorizadoPor, vendidoPor: permiso.vendidoPor, motivo, lotes };
  }

  private async gastar({ operador, cajaId, permiso }: PedidoDeRevision, detalle: DetalleDeVencidos): Promise<string> {
    const { autorizacionId, referencia, clienteId, motivo, motivoTexto } = permiso;
    if (!autorizacionId) {
      const [primero] = detalle.lotes;
      throw new AutorizacionDeLoteVencidoRequerida(primero!.producto, primero!.codigo);
    }
    const texto = textoDelMotivo(motivo, motivoTexto);
    if (!texto) throw new FaltaMotivoDeLoteVencido();
    const hash = hashDeLotesVencidos({ cajaId, referencia, clienteId, motivo: texto, lotes: detalle.lotes });
    const consumida = await this.autorizaciones.gastarPorHuella(operador, {
      ...{ autorizacionId, accion: 'vender_lote_vencido', cajaId, hash },
      montoEnCentavos: detalle.montoEnCentavos,
    });
    return consumida.autorizadaPor;
  }

  private async vencidos({ lineas, fecha }: LotesPorRevisar) {
    const pedido = cantidadPorLote(lineas);
    if (pedido.size === 0) return [];
    const lotes = await this.inventarios.lotes([...pedido.keys()]);
    return lotes
      .filter((lote) => estaVencido(lote.fechaDeVencimiento, fecha))
      .map((lote) => {
        const linea = lineas.find((candidata) => candidata.loteId === lote.id)!;
        const datos = { fechaDeVencimiento: lote.fechaDeVencimiento!, producto: linea.descripcion };
        return { ...lote, ...datos, articuloId: linea.articuloId!, pedido: pedido.get(lote.id)! };
      });
  }

  private async conExistencia(
    { bodegaId }: LotesPorRevisar,
    vencidos: Awaited<ReturnType<RevisionDeLotesVencidos['vencidos']>>,
  ): Promise<LoteVencidoDeLaOperacion[]> {
    const articuloIds = [...new Set(vencidos.map((lote) => lote.articuloId))];
    const articulos = await this.inventarios.existenciasDe(bodegaId, articuloIds);
    return vencidos.map((lote) => {
      const articulo = articulos.find((a) => a.articuloId === lote.articuloId);
      const disponible = articulo?.lotes.find((l) => l.id === lote.id)?.disponible ?? '0';
      const unidad = articulo?.unidad ?? '';
      if (Number(disponible) === 0 || cantidadEnDiezmilesimas(disponible) < lote.pedido) {
        throw new LoteVencidoInsuficiente({ ...lote, disponible, unidad });
      }
      const { id: loteId, producto, codigo, fechaDeVencimiento } = lote;
      return { loteId, producto, codigo, fechaDeVencimiento, cantidad: cantidadCanonica(lote.pedido), unidad };
    });
  }
}
