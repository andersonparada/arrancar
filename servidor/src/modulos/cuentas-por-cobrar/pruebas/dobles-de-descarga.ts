import { randomUUID } from 'node:crypto';
import type { ArticuloDelMostradorDto } from '../aplicacion/dto/existencias-del-mostrador.dto.js';
import type { ControlDeExistencias } from '../aplicacion/puertos/control-de-existencias.js';
import type {
  AnulacionDeSalida,
  DevolucionDeSalida,
  LecturasDeInventarios,
  LoteDeVenta,
  OrdenesDeInventarios,
  PedidoDeSalida,
  ResultadoDeSalida,
  SalidaGuardadaDeVenta,
} from '../aplicacion/puertos/puertos-de-descarga.js';

/** Inventarios falso: cada artículo cuesta Q1.00 por renglón y falla lo que esté en `sinExistencia`. */
export class InventariosEnMemoria implements OrdenesDeInventarios, LecturasDeInventarios {
  readonly salidas: PedidoDeSalida[] = [];
  readonly anulaciones: AnulacionDeSalida[] = [];
  readonly devoluciones: DevolucionDeSalida[] = [];
  readonly sinExistencia = new Set<string>();
  readonly bodegas = new Map<string, string>();
  readonly lotesGuardados: LoteDeVenta[] = [];
  readonly mesesExigidos: string[] = [];
  mesCerrado = false;
  articulos: ArticuloDelMostradorDto[] = [];

  async registrarSalida(_operador: unknown, pedido: PedidoDeSalida): Promise<ResultadoDeSalida> {
    const falta = pedido.renglones.find((r) => this.sinExistencia.has(r.articuloId));
    if (falta) return { tipo: 'sin_existencia', articuloId: falta.articuloId };
    this.salidas.push(pedido);
    return {
      tipo: 'hecha',
      documentoId: randomUUID(),
      costoCentavos: pedido.renglones.length * 100,
      costosPorRenglon: pedido.renglones.map(() => 100),
    };
  }

  async anularSalida(_operador: unknown, anulacion: AnulacionDeSalida): Promise<boolean> {
    if (this.mesCerrado) return false;
    this.anulaciones.push(anulacion);
    return true;
  }

  async devolverSalida(_operador: unknown, devolucion: DevolucionDeSalida): Promise<void> {
    this.devoluciones.push(devolucion);
  }

  async exigirMesAbierto(_operador: unknown, fecha: string): Promise<void> {
    this.mesesExigidos.push(fecha);
  }

  async veLaBodega(bodegaId: string): Promise<boolean> {
    return this.bodegas.has(bodegaId);
  }

  async bodega(bodegaId: string): Promise<{ id: string; nombre: string } | null> {
    const nombre = this.bodegas.get(bodegaId);
    return nombre === undefined ? null : { id: bodegaId, nombre };
  }

  async existenciasParaVender(): Promise<ArticuloDelMostradorDto[]> {
    return this.articulos;
  }

  async existenciasDe(_bodegaId: string, ids: readonly string[]): Promise<ArticuloDelMostradorDto[]> {
    return this.articulos.filter((articulo) => ids.includes(articulo.articuloId));
  }

  async lotes(ids: readonly string[]): Promise<LoteDeVenta[]> {
    return this.lotesGuardados.filter((lote) => ids.includes(lote.id));
  }

  async diasDeAvisoDeVencimiento(): Promise<number> {
    return 30;
  }

  async salida(): Promise<SalidaGuardadaDeVenta> {
    return { renglones: [{ movimientoDeSalidaId: 'movimiento-1', cantidad: '1.0000' }] };
  }
}

export class ControlDeExistenciasEnMemoria implements ControlDeExistencias {
  constructor(public encendido = true) {}

  async activo(): Promise<boolean> {
    return this.encendido;
  }
}
