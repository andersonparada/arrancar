import type { AnulacionConMotivo } from '../aplicacion/puertos/puertos-de-saldo-a-favor.js';
import type {
  CastigoLeido,
  ConsultasDeCastigos,
  RepositorioDeCastigos,
} from '../aplicacion/puertos/puertos-de-castigos.js';
import type { Castigo, CastigoNuevo, Recuperacion, RecuperacionNueva } from '../dominio/castigo.js';

export class CastigosEnMemoria implements RepositorioDeCastigos, ConsultasDeCastigos {
  lista: Castigo[] = [];
  devueltas: Recuperacion[] = [];

  async agregar(nuevo: CastigoNuevo): Promise<Castigo> {
    const castigo: Castigo = { ...nuevo, archivoId: null, estado: 'vigente' };
    this.lista.push(castigo);
    return castigo;
  }

  async bloquear(id: string): Promise<Castigo | null> {
    return this.lista.find((castigo) => castigo.id === id) ?? null;
  }

  async anular(id: string, _anulacion: AnulacionConMotivo): Promise<void> {
    this.lista = this.lista.map((c) => (c.id === id ? { ...c, estado: 'anulado' } : c));
  }

  async ponerArchivo(id: string, archivoId: string): Promise<void> {
    this.lista = this.lista.map((c) => (c.id === id ? { ...c, archivoId } : c));
  }

  async recuperaciones(castigoIds: readonly string[]): Promise<Recuperacion[]> {
    return this.devueltas.filter((r) => castigoIds.includes(r.castigoId));
  }

  async fechasDeRecuperacionDelCargo(cargoId: string): Promise<string[]> {
    const propios = this.lista.filter((c) => c.cargoId === cargoId).map(({ id }) => id);
    const vigentes = (await this.recuperaciones(propios)).filter((r) => r.estado === 'vigente');
    return vigentes.map(({ fecha }) => fecha);
  }

  async buscarRecuperacion(id: string): Promise<Recuperacion | null> {
    return this.devueltas.find((r) => r.id === id) ?? null;
  }

  async agregarRecuperacion(nueva: RecuperacionNueva): Promise<Recuperacion> {
    const recuperacion: Recuperacion = { ...nueva, estado: 'vigente' };
    this.devueltas.push(recuperacion);
    return recuperacion;
  }

  async anularRecuperacion(id: string): Promise<void> {
    this.devueltas = this.devueltas.map((r) => (r.id === id ? { ...r, estado: 'anulado' } : r));
  }

  async listar(): Promise<{ filas: CastigoLeido[]; total: number }> {
    const filas = this.lista.map((castigo) => this.leido(castigo));
    return { filas, total: filas.length };
  }

  async buscar(id: string): Promise<(Castigo & CastigoLeido) | null> {
    const castigo = this.lista.find((c) => c.id === id);
    return castigo ? this.leido(castigo) : null;
  }

  /** Lo que el cargo tiene rebajado por castigos vigentes, neto de lo recuperado. */
  rebajado(cargoId: string): number {
    const propios = this.lista.filter((c) => c.cargoId === cargoId && c.estado === 'vigente');
    const castigado = propios.reduce((suma, c) => suma + c.montoCentavos, 0);
    const recuperado = this.devueltas
      .filter((r) => r.estado === 'vigente' && propios.some((c) => c.id === r.castigoId))
      .reduce((suma, r) => suma + r.montoCentavos, 0);
    return castigado - recuperado;
  }

  private leido(castigo: Castigo): CastigoLeido {
    const clase = 'formal' as const;
    const datos = { clienteNombre: 'Distribuidora Quiroa', serie: 'A', numeroDelDocumento: '1' };
    return { ...castigo, ...datos, clase, motivoDeAnulacion: null };
  }
}
