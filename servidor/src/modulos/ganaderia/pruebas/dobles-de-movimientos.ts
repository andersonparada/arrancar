import type { BajaDelMovimiento } from '../aplicacion/dto/movimiento-de-lote.dto.js';
import type {
  MovimientoGuardado,
  RepositorioMovimientosDeLote,
} from '../aplicacion/puertos/repositorio-movimientos-de-lote.js';
import type { MovimientoDeLote } from '../dominio/movimiento-de-lote.js';

/** El libro de cabezas en memoria; `usuarioId` es quien registra lo que se agrega. */
export class MovimientosEnMemoria implements RepositorioMovimientosDeLote {
  private readonly filas: MovimientoGuardado[] = [];

  usuarioId: string | null = null;

  readonly bloqueos: string[][] = [];

  private todos(): MovimientoDeLote[] {
    return this.filas.map((fila) => fila.movimiento);
  }

  async bloquear(loteIds: string[]): Promise<void> {
    this.bloqueos.push(loteIds);
  }

  async delLote(loteId: string): Promise<MovimientoDeLote[]> {
    return this.todos()
      .filter((m) => m.instantanea().loteId === loteId)
      .sort((a, b) => a.instantanea().fecha.localeCompare(b.instantanea().fecha));
  }

  async buscar(movimientoId: string): Promise<MovimientoDeLote | null> {
    return this.todos().find((m) => m.id.valor === movimientoId) ?? null;
  }

  async porClave(clave: string): Promise<MovimientoGuardado[]> {
    return this.filas.filter((fila) => fila.movimiento.instantanea().claveDeCaptura === clave);
  }

  async delParto(partoId: string): Promise<MovimientoDeLote[]> {
    return this.todos().filter((m) => {
      const { partoId: suyo, estado } = m.instantanea();
      return suyo === partoId && estado === 'vigente';
    });
  }

  async madresDelLibro(): Promise<Map<string, string>> {
    return new Map();
  }

  async delPar(parId: string): Promise<MovimientoDeLote[]> {
    return this.todos().filter((m) => m.instantanea().parId === parId);
  }

  async deLaBaja(bajaId: string): Promise<MovimientoDeLote | null> {
    return this.todos().find((m) => m.instantanea().bajaId === bajaId) ?? null;
  }

  async deLaCompra(compraId: string): Promise<MovimientoDeLote[]> {
    return this.todos().filter((m) => {
      const { compraId: suya, estado } = m.instantanea();
      return suya === compraId && estado === 'vigente';
    });
  }

  async delTraslado(trasladoId: string): Promise<MovimientoDeLote[]> {
    return this.todos().filter((m) => {
      const { trasladoId: suyo, estado } = m.instantanea();
      return suyo === trasladoId && estado === 'vigente';
    });
  }

  async bajasDelLote(): Promise<Map<string, BajaDelMovimiento>> {
    return new Map();
  }

  async muertesPorBaja(): Promise<number> {
    return 0;
  }

  async agregar(movimientos: MovimientoDeLote[]): Promise<void> {
    this.filas.push(...movimientos.map((movimiento) => ({ movimiento, registradoPor: this.usuarioId })));
  }

  async guardarAnulacion(): Promise<void> {}
}
