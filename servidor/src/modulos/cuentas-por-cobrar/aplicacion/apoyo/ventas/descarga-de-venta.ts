import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaCalculada } from '../../../dominio/calculo-de-lineas.js';
import type { Caja } from '../../../dominio/caja.js';
import { estaVencido, lineasConDescarga } from '../../../dominio/descarga-de-venta.js';
import {
  CajaSinBodega,
  LoteVencido,
  SinExistencia,
  UsuarioSinBodegaDeLaCaja,
} from '../../../dominio/errores-de-descarga.js';
import type {
  LecturasDeInventarios,
  OrdenesDeInventarios,
  ResultadoDeSalida,
} from '../../puertos/puertos-de-descarga.js';

/** Cómo quedó la descarga de una línea y lo que costó (nulo si no ha salido del kardex). */
export interface DescargaDeLinea {
  estado: 'hecha' | 'pendiente';
  costo: string | null;
}

/** La descarga de toda la venta; `lineas` va por el orden de cada línea y solo trae las que descargan. */
export interface DescargaHecha {
  documentoId: string | null;
  costo: string | null;
  lineas: ReadonlyMap<number, DescargaDeLinea>;
}

export interface PedidoDeDescarga {
  operador: Operador;
  ventaId: string;
  caja: Caja;
  fecha: string;
  lineas: readonly LineaCalculada[];
  sinExistencia: 'bloquear' | 'descarga_pendiente';
}

type Salida = Extract<ResultadoDeSalida, { tipo: 'hecha' }>;

function resultado(todas: readonly LineaCalculada[], hechas: readonly LineaCalculada[], salida: Salida | null) {
  const lineas = new Map<number, DescargaDeLinea>(todas.map((l) => [l.orden, { estado: 'pendiente', costo: null }]));
  hechas.forEach((linea, i) =>
    lineas.set(linea.orden, { estado: 'hecha', costo: deCentavos(salida!.costosPorRenglon[i]!) }),
  );
  return {
    documentoId: salida?.documentoId ?? null,
    costo: salida ? deCentavos(salida.costoCentavos) : null,
    lineas,
  };
}

/**
 * La descarga de lo vendido (§24.2): una sola orden a Inventarios con la venta como origen. Lo que no tiene existencia
 * se deja `pendiente` (o bloquea la venta, según la empresa) y lo demás sale en esa misma orden.
 */
export class DescargaDeVenta {
  constructor(private readonly dependencias: { ordenes: OrdenesDeInventarios; inventarios: LecturasDeInventarios }) {}

  /**
   * @throws CajaSinBodega o UsuarioSinBodegaDeLaCaja si no hay de dónde descargar.
   * @throws LoteVencido si algún lote elegido venció antes de la fecha de la venta.
   * @throws SinExistencia si no alcanza y la empresa pide bloquear.
   */
  async descargar(pedido: PedidoDeDescarga): Promise<DescargaHecha> {
    const lineas = lineasConDescarga(pedido.lineas);
    if (lineas.length === 0) return { documentoId: null, costo: null, lineas: new Map() };
    const bodegaId = await this.bodegaDe(pedido.caja);
    await this.exigirLotesVigentes(lineas, pedido.fecha);
    let porSalir = lineas;
    while (porSalir.length > 0) {
      const salida = await this.ordenar(pedido, bodegaId, porSalir);
      if (salida.tipo === 'hecha') return resultado(lineas, porSalir, salida);
      porSalir = this.sinLoQueNoAlcanza(pedido, porSalir, salida.articuloId);
    }
    return resultado(lineas, [], null);
  }

  private async bodegaDe(caja: Caja): Promise<string> {
    const { bodegaId } = caja.instantanea();
    if (!bodegaId) throw new CajaSinBodega();
    if (!(await this.dependencias.inventarios.veLaBodega(bodegaId))) throw new UsuarioSinBodegaDeLaCaja();
    return bodegaId;
  }

  /** Se revisa antes de ordenar: un lote vencido nunca queda por descargar. */
  private async exigirLotesVigentes(lineas: readonly LineaCalculada[], fecha: string): Promise<void> {
    const ids = lineas.flatMap((linea) => (linea.loteId ? [linea.loteId] : []));
    if (ids.length === 0) return;
    for (const lote of await this.dependencias.inventarios.lotes(ids)) {
      if (!estaVencido(lote.fechaDeVencimiento, fecha)) continue;
      const linea = lineas.find((candidata) => candidata.loteId === lote.id)!;
      throw new LoteVencido(linea.descripcion, { ...lote, fechaDeVencimiento: lote.fechaDeVencimiento! });
    }
  }

  private ordenar({ operador, ventaId, fecha }: PedidoDeDescarga, bodegaId: string, lineas: LineaCalculada[]) {
    return this.dependencias.ordenes.registrarSalida(operador, {
      ventaId,
      bodegaId,
      fecha,
      renglones: lineas.map((l) => ({ articuloId: l.articuloId!, loteId: l.loteId, cantidad: l.cantidad })),
    });
  }

  /** Aparta las líneas del artículo que no alcanzó; si no se sabe cuál fue, todas quedan pendientes. */
  private sinLoQueNoAlcanza(
    { sinExistencia }: PedidoDeDescarga,
    lineas: LineaCalculada[],
    articuloId: string | null,
  ): LineaCalculada[] {
    const faltante = lineas.find((linea) => linea.articuloId === articuloId);
    if (sinExistencia === 'bloquear') throw new SinExistencia((faltante ?? lineas[0]!).descripcion, articuloId);
    return faltante ? lineas.filter((linea) => linea.articuloId !== articuloId) : [];
  }
}
