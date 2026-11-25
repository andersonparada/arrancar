import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { CuotaDeLaListaDto, CuotaDeRentaDto, FiltrosDeCuotas } from '../aplicacion/dto/cuota.dto.js';
import type { CalendarioPorExtender, ConsultasCuotas, RepositorioCuotas } from '../aplicacion/puertos/cuotas.js';
import type { CuotaDeRenta, CuotaDeRentaId } from '../dominio/cuota-de-renta.js';
import type { ContratosEnMemoria } from './dobles-de-contratos.js';

/** Guarda las cuotas en memoria y responde tanto de repositorio como de consultas. */
export class CuotasEnMemoria implements RepositorioCuotas, ConsultasCuotas {
  readonly registros = new Map<string, CuotaDeRenta>();

  constructor(private readonly contratos: ContratosEnMemoria) {}

  async buscarBloqueando(id: CuotaDeRentaId): Promise<CuotaDeRenta | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(cuotas: CuotaDeRenta[]): Promise<void> {
    for (const cuota of cuotas) this.registros.set(cuota.id.valor, cuota);
  }

  async guardar(cuota: CuotaDeRenta): Promise<void> {
    this.registros.set(cuota.id.valor, cuota);
  }

  async quitar(cuotas: CuotaDeRenta[]): Promise<void> {
    for (const cuota of cuotas) this.registros.delete(cuota.id.valor);
  }

  async todasDelContrato(contratoId: string): Promise<CuotaDeRenta[]> {
    return this.entidades(contratoId);
  }

  async delContrato(contratoId: string): Promise<CuotaDeRentaDto[]> {
    return this.entidades(contratoId).map((cuota) => this.aDto(cuota));
  }

  async listar(_filtros: FiltrosDeCuotas): Promise<CuotaDeLaListaDto[]> {
    return [];
  }

  async obtener(cuotaId: string): Promise<CuotaDeRentaDto> {
    const cuota = this.registros.get(cuotaId);
    if (!cuota) throw new RecursoNoEncontrado('La cuota');
    return this.aDto(cuota);
  }

  async conteoDelContrato(contratoId: string, hoy: string): Promise<{ documentadas: number; vencidas: number }> {
    const propias = this.entidades(contratoId).map((cuota) => cuota.instantanea());
    return {
      documentadas: propias.filter(({ estado }) => estado === 'documentada').length,
      vencidas: propias.filter(({ estado, vencimiento }) => estado === 'pendiente' && vencimiento < hoy).length,
    };
  }

  async calendariosPorExtender(limite: string): Promise<CalendarioPorExtender[]> {
    return [...this.contratos.registros.values()]
      .map((contrato) => contrato.instantanea())
      .filter(
        (c) =>
          c.estado === 'vigente' &&
          c.formaDeRenta !== null &&
          c.periodicidad !== 'por_cosecha' &&
          c.periodicidad !== 'unica' &&
          (c.fechaDeFin === null || c.prorrogaAutomatica) &&
          this.ultimoPeriodo(c.id.valor) !== null &&
          this.ultimoPeriodo(c.id.valor)! < limite,
      )
      .map((c) => ({ contratoId: c.id.valor }));
  }

  private entidades(contratoId: string): CuotaDeRenta[] {
    return [...this.registros.values()]
      .filter((cuota) => cuota.instantanea().contratoId.valor === contratoId)
      .sort((a, b) => a.instantanea().numero - b.instantanea().numero);
  }

  private ultimoPeriodo(contratoId: string): string | null {
    const periodos = this.entidades(contratoId).map((cuota) => cuota.instantanea().periodoHasta);
    return periodos.length === 0 ? null : periodos.reduce((mayor, actual) => (actual > mayor ? actual : mayor));
  }

  private aDto(cuota: CuotaDeRenta): CuotaDeRentaDto {
    const { id, empresaId, contratoId, marcadaPor, marcadaEn, ...datos } = cuota.instantanea();
    return { ...datos, id: id.valor, contratoId: contratoId.valor, marcadaEn: marcadaEn?.toISOString() ?? null };
  }
}
