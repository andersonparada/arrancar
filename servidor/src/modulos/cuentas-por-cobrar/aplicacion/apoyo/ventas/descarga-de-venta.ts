import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Caja } from '../../../dominio/caja.js';
import { estaVencido, lineasConDescarga, type LineaPorDescargar } from '../../../dominio/descarga-de-venta.js';
import { CajaSinBodega, SinExistencia, UsuarioSinBodegaDeLaCaja } from '../../../dominio/errores-de-descarga.js';
import type {
  LecturasDeInventarios,
  OrdenesDeInventarios,
  ModulosDeLaVenta,
  ResultadoDeSalida,
} from '../../puertos/puertos-de-descarga.js';
import type { OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';
import { avisoDeLaCorta, RenglonesDeReceta, type PorAnotar } from './renglones-de-receta.js';
import type { AutorizacionesDeVenta } from './autorizaciones-de-venta.js';
import { exigirLotePorRegistrar } from './revision-de-lote-por-registrar.js';
import {
  RevisionDeLotesVencidos,
  type PermisoDeVencidos,
  type VencidoAutorizado,
} from './revision-de-lotes-vencidos.js';

/** Cómo quedó la descarga de una línea y lo que costó (nulo si no ha salido del kardex). */
export interface DescargaDeLinea {
  estado: 'hecha' | 'pendiente';
  costo: string | null;
  /** El documento de Inventarios con el que salió. */
  documentoId: string | null;
}

/** La descarga de toda la venta; `lineas` va por el orden de cada línea y solo trae las que descargan. */
export interface DescargaHecha {
  /** Lo que quedó por descargar porque a una receta le falta algo. */
  avisos: string[];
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
  /** La venta: lo preparado al venderla queda ligado a ella. */
  ventaId: string;
  caja: Caja;
  fecha: string;
  lineas: readonly LineaPorDescargar[];
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  vencidos: PermisoDeVencidos;
}

type Salida = Extract<ResultadoDeSalida, { tipo: 'hecha' }>;

const SIN_DESCARGA: DescargaHecha = {
  documentoId: null,
  costo: null,
  lineas: new Map(),
  vencidos: null,
  avisos: [],
};

const PENDIENTE: DescargaDeLinea = { estado: 'pendiente', costo: null, documentoId: null };

/** Una línea repartida en varios lotes suma el costo de todos sus renglones. */
function resultado(
  todas: readonly LineaPorDescargar[],
  hechas: readonly LineaPorDescargar[],
  salida: Salida | null,
): Omit<DescargaHecha, 'vencidos' | 'avisos'> {
  const lineas = new Map<number, DescargaDeLinea>(todas.map((l) => [l.orden, PENDIENTE]));
  const costos = new Map<number, number>();
  hechas.forEach(({ orden }, i) => costos.set(orden, (costos.get(orden) ?? 0) + salida!.costosPorRenglon[i]!));
  for (const [orden, costo] of costos) {
    lineas.set(orden, { estado: 'hecha', costo: deCentavos(costo), documentoId: salida!.documentoId });
  }
  return { documentoId: salida?.documentoId ?? null, costo: salida ? deCentavos(salida.costoCentavos) : null, lineas };
}

/** Cuáles de esas líneas piden un lote vencido a la fecha de la salida. */
async function conLoteVencido(
  inventarios: LecturasDeInventarios,
  fecha: string,
  lineas: readonly LineaPorDescargar[],
): Promise<LineaPorDescargar[]> {
  const ids = lineas.flatMap((linea) => (linea.loteId ? [linea.loteId] : []));
  if (ids.length === 0) return [];
  const lotes = await inventarios.lotes(ids);
  const vencidos = new Set(lotes.filter((l) => estaVencido(l.fechaDeVencimiento, fecha)).map((l) => l.id));
  return lineas.filter((linea) => linea.loteId && vencidos.has(linea.loteId));
}

export interface DependenciasDeDescarga {
  ordenes: OrdenesDeInventarios;
  inventarios: LecturasDeInventarios;
  modulos: ModulosDeLaVenta;
  produccion: OrdenesDeProduccion;
}

/**
 * La descarga de lo vendido (§24.2): una sola orden a Inventarios con la venta como origen. Lo que no tiene existencia
 * se deja `pendiente` (o bloquea la venta, según la empresa) y lo demás sale en esa misma orden.
 */
export class DescargaDeVenta {
  private readonly lotes: RevisionDeLotesVencidos;
  private readonly recetas: RenglonesDeReceta;

  constructor(
    private readonly dependencias: DependenciasDeDescarga,
    autorizaciones: AutorizacionesDeVenta,
  ) {
    this.lotes = new RevisionDeLotesVencidos(dependencias.inventarios, autorizaciones);
    this.recetas = new RenglonesDeReceta(dependencias.produccion);
  }

  /** Lo elegido de un pedido, que todavía no descarga nada. @throws RequiereProduccion y las de la elección. */
  anotarElecciones(pedido: PorAnotar, lineas: readonly LineaPorDescargar[]): Promise<void> {
    return this.recetas.anotar(pedido, lineas);
  }

  /**
   * @throws CajaSinBodega o UsuarioSinBodegaDeLaCaja si no hay de dónde descargar.
   * @throws RequiereInventarios si el módulo se desactivó.
   * @throws MesCerrado si el mes ya se cerró, aunque nada llegue a salir.
   * @throws LoteVencido y las reglas de los vencidos; SinExistencia si no alcanza y la empresa pide bloquear.
   * @throws Las de `exigirLotePorRegistrar`.
   */
  async descargar(pedido: PedidoDeDescarga): Promise<DescargaHecha> {
    const lineas = lineasConDescarga(pedido.lineas);
    if (lineas.length === 0) return SIN_DESCARGA;
    const { operador, caja, fecha, vencidos: permiso } = pedido;
    await this.dependencias.modulos.exigirActivos(operador);
    // Antes de todo: el candado del mes queda hasta el final, aunque la salida se deshaga por falta de existencia.
    await this.dependencias.ordenes.exigirMesAbierto(operador, fecha);
    const bodegaId = await this.bodegaDe(caja);
    const porRegistrar = lineas.filter((linea) => linea.lotePorRegistrar);
    const { inventarios } = this.dependencias;
    await exigirLotePorRegistrar(inventarios, { ...pedido, bodegaId, lineas: porRegistrar });
    const revision = { operador, cajaId: caja.id.valor, bodegaId, fecha, lineas, permiso };
    const vencidos = await this.lotes.revisar(revision);
    return { ...(await this.sacar(pedido, bodegaId, lineas)), vencidos };
  }

  /**
   * Aparta lo que no alcance y reintenta con lo demás. Lo de receta se vuelve a proponer en cada intento, porque lo que
   * deja de salir sin receta queda disponible para ella.
   */
  private async sacar(pedido: PedidoDeDescarga, bodegaId: string, lineas: LineaPorDescargar[]) {
    let porSalir = lineas.filter((linea) => !linea.lotePorRegistrar);
    let avisos: string[] = [];
    while (porSalir.length > 0) {
      const { renglones, cortas } = await this.recetas.renglones(pedido, bodegaId, porSalir);
      avisos = cortas.map(avisoDeLaCorta);
      if (renglones.length === 0) break;
      const salida = await this.ordenar(pedido, bodegaId, renglones);
      if (salida.tipo === 'hecha') return { ...resultado(lineas, renglones, salida), avisos };
      porSalir = await this.sinLoQueNoAlcanza(pedido, porSalir, salida.articuloId);
    }
    return { ...resultado(lineas, [], null), avisos };
  }

  private async bodegaDe(caja: Caja): Promise<string> {
    const { bodegaId } = caja.instantanea();
    if (!bodegaId) throw new CajaSinBodega();
    if (!(await this.dependencias.inventarios.veLaBodega(bodegaId))) throw new UsuarioSinBodegaDeLaCaja();
    return bodegaId;
  }

  private ordenar({ operador, origenId, fecha }: PedidoDeDescarga, bodegaId: string, lineas: LineaPorDescargar[]) {
    return this.dependencias.ordenes.registrarSalida(operador, {
      origenId,
      bodegaId,
      fecha,
      renglones: lineas.map((l) => ({
        ...{ articuloId: l.articuloId!, loteId: l.loteId, cantidad: l.cantidad },
        lineaDeOrigenId: l.lineaId ?? null,
      })),
    });
  }

  /**
   * Aparta las líneas del artículo que no alcanzó; si no se sabe cuál fue, todas quedan pendientes. Una línea se aparta
   * completa, con todos sus lotes, y la que lleva uno vencido nunca se aparta: si solo ellas quedan, no sale nada.
   */
  private async sinLoQueNoAlcanza(
    pedido: PedidoDeDescarga,
    lineas: LineaPorDescargar[],
    articuloId: string | null,
  ): Promise<LineaPorDescargar[]> {
    const delArticulo = lineas.filter((linea) => articuloId === null || linea.articuloId === articuloId);
    const vencidas = await conLoteVencido(this.dependencias.inventarios, pedido.fecha, delArticulo);
    const retenidas = new Set(vencidas.map((linea) => linea.orden));
    const apartadas = new Set(delArticulo.map((linea) => linea.orden).filter((orden) => !retenidas.has(orden)));
    if (pedido.sinExistencia === 'bloquear' || apartadas.size === 0) {
      throw new SinExistencia((delArticulo[0] ?? lineas[0]!).descripcion, articuloId);
    }
    return lineas.filter((linea) => !apartadas.has(linea.orden));
  }
}
