import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaCalculada } from '../../../dominio/calculo-de-lineas.js';
import type { Caja } from '../../../dominio/caja.js';
import { lineasConDescarga } from '../../../dominio/descarga-de-venta.js';
import { CajaSinBodega, SinExistencia, UsuarioSinBodegaDeLaCaja } from '../../../dominio/errores-de-descarga.js';
import type {
  LecturasDeInventarios,
  OrdenesDeInventarios,
  ResultadoDeSalida,
} from '../../puertos/puertos-de-descarga.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import {
  RevisionDeLotesVencidos,
  type PermisoDeVencidos,
  type VencidoAutorizado,
} from './revision-de-lotes-vencidos.js';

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
  /** Lo vencido que salió con autorización; para la auditoría. */
  vencidos: VencidoAutorizado | null;
}

export interface PedidoDeDescarga {
  operador: Operador;
  /** A qué queda ligada la salida en Inventarios: la venta o, al descargar lo pendiente, la línea. */
  origenId: string;
  caja: Caja;
  fecha: string;
  lineas: readonly LineaPorSacar[];
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  vencidos: PermisoDeVencidos;
}

/** Lo que hace falta de una línea para sacarla de la bodega. */
export type LineaPorSacar = Pick<
  LineaCalculada,
  'orden' | 'descarga' | 'articuloId' | 'loteId' | 'cantidad' | 'descripcion'
>;

type Salida = Extract<ResultadoDeSalida, { tipo: 'hecha' }>;

function resultado(
  todas: readonly LineaPorSacar[],
  hechas: readonly LineaPorSacar[],
  salida: Salida | null,
): Omit<DescargaHecha, 'vencidos'> {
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
  private readonly lotes: RevisionDeLotesVencidos;

  constructor(
    private readonly dependencias: { ordenes: OrdenesDeInventarios; inventarios: LecturasDeInventarios },
    autorizaciones: AutorizacionesDeVenta,
  ) {
    this.lotes = new RevisionDeLotesVencidos(dependencias.inventarios, autorizaciones);
  }

  /**
   * @throws CajaSinBodega o UsuarioSinBodegaDeLaCaja si no hay de dónde descargar.
   * @throws LoteVencido o AutorizacionDeLoteVencidoRequerida si algún lote elegido venció antes de la fecha.
   * @throws SinExistencia si no alcanza y la empresa pide bloquear.
   */
  async descargar(pedido: PedidoDeDescarga): Promise<DescargaHecha> {
    const lineas = lineasConDescarga(pedido.lineas);
    if (lineas.length === 0) return { documentoId: null, costo: null, lineas: new Map(), vencidos: null };
    const bodegaId = await this.bodegaDe(pedido.caja);
    const { operador, caja, fecha, vencidos: permiso } = pedido;
    const vencidos = await this.lotes.revisar({ operador, cajaId: caja.id.valor, fecha, lineas, permiso });
    return { ...(await this.sacar(pedido, bodegaId, lineas)), vencidos };
  }

  /** Aparta lo que no alcance y reintenta con lo demás. */
  private async sacar(pedido: PedidoDeDescarga, bodegaId: string, lineas: LineaPorSacar[]) {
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

  private ordenar({ operador, origenId, fecha }: PedidoDeDescarga, bodegaId: string, lineas: LineaPorSacar[]) {
    return this.dependencias.ordenes.registrarSalida(operador, {
      origenId,
      bodegaId,
      fecha,
      renglones: lineas.map((l) => ({ articuloId: l.articuloId!, loteId: l.loteId, cantidad: l.cantidad })),
    });
  }

  /** Aparta las líneas del artículo que no alcanzó; si no se sabe cuál fue, todas quedan pendientes. */
  private sinLoQueNoAlcanza(
    { sinExistencia }: PedidoDeDescarga,
    lineas: LineaPorSacar[],
    articuloId: string | null,
  ): LineaPorSacar[] {
    const faltante = lineas.find((linea) => linea.articuloId === articuloId);
    if (sinExistencia === 'bloquear') throw new SinExistencia((faltante ?? lineas[0]!).descripcion, articuloId);
    return faltante ? lineas.filter((linea) => linea.articuloId !== articuloId) : [];
  }
}
