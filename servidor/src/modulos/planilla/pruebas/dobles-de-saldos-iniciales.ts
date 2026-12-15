import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  RelacionAnteriorAlCorte,
  SaldoInicialDto,
  TrabajadorParaSaldo,
} from '../aplicacion/dto/saldo-inicial.dto.js';
import type {
  CargaInicial,
  ConsultasDeSaldosIniciales,
  EstadoDeLaCarga,
  RepositorioDeSaldosIniciales,
} from '../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import type { SaldoInicial, SaldoInicialId } from '../dominio/saldo-inicial.js';

/** La carga inicial que la prueba ajusta a su gusto. */
export class CargaInicialDePrueba implements CargaInicial {
  constructor(public estado: EstadoDeLaCarga = { fechaDeInicio: '2026-03-01', cerrada: false }) {}

  async obtener(_operador: Operador): Promise<EstadoDeLaCarga> {
    return this.estado;
  }
}

/** Una persona de prueba con su relación (la que existía al corte) y desde cuándo empezó. */
export interface PersonaDePrueba extends TrabajadorParaSaldo {
  relacion: RelacionAnteriorAlCorte | null;
  fechaDeInicio: string;
}

/** Guarda los saldos iniciales en memoria y responde tanto de repositorio como de consultas. */
export class SaldosInicialesEnMemoria implements RepositorioDeSaldosIniciales, ConsultasDeSaldosIniciales {
  private readonly registros = new Map<string, SaldoInicial>();
  /** El último día de corte que se puso a todos los saldos. */
  corteReubicado: string | null = null;

  constructor(private readonly personas: PersonaDePrueba[] = []) {}

  async buscar(id: SaldoInicialId): Promise<SaldoInicial | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async existeDeLaRelacion(relacionId: string): Promise<boolean> {
    return [...this.registros.values()].some((saldo) => saldo.instantanea().relacionId === relacionId);
  }

  async agregar(saldo: SaldoInicial): Promise<void> {
    this.registros.set(saldo.id.valor, saldo);
  }

  async guardar(saldo: SaldoInicial): Promise<void> {
    this.registros.set(saldo.id.valor, saldo);
  }

  async eliminar(saldo: SaldoInicial): Promise<void> {
    this.registros.delete(saldo.id.valor);
  }

  async reubicar(fechaDeCorte: string): Promise<void> {
    this.corteReubicado = fechaDeCorte;
  }

  async listar(): Promise<SaldoInicialDto[]> {
    return [...this.registros.values()].map((saldo) => this.aDto(saldo));
  }

  async obtener(saldoId: string): Promise<SaldoInicialDto> {
    const saldo = this.registros.get(saldoId);
    if (!saldo) throw new RecursoNoEncontrado('El saldo inicial');
    return this.aDto(saldo);
  }

  async trabajadoresAlCorte(): Promise<TrabajadorParaSaldo[]> {
    return this.personas.filter(({ relacion }) => relacion).map(({ id, nombre, codigo }) => ({ id, nombre, codigo }));
  }

  async relacionAnteriorAlCorte(trabajadorId: string): Promise<RelacionAnteriorAlCorte | null> {
    const persona = this.personas.find(({ id }) => id === trabajadorId);
    if (!persona) throw new RecursoNoEncontrado('El trabajador');
    return persona.relacion;
  }

  async trabajadoresSinSaldo(): Promise<TrabajadorParaSaldo[]> {
    const conSaldo = new Set([...this.registros.values()].map((saldo) => saldo.instantanea().trabajadorId));
    return this.personas
      .filter(({ id, relacion }) => relacion && !conSaldo.has(id))
      .map(({ id, nombre, codigo }) => ({ id, nombre, codigo }));
  }

  async conteoDeLaRevision(): Promise<{ saldos: number; sinSaldo: number }> {
    return { saldos: this.registros.size, sinSaldo: (await this.trabajadoresSinSaldo()).length };
  }

  async saldosConRelacionDesde(fecha: string): Promise<number> {
    const desde = new Map(this.personas.map((persona) => [persona.id, persona.fechaDeInicio]));
    return [...this.registros.values()].filter((saldo) => (desde.get(saldo.instantanea().trabajadorId) ?? '') >= fecha)
      .length;
  }

  private aDto(saldo: SaldoInicial): SaldoInicialDto {
    const { id, empresaId, localidadId, grupoDePagoId, ...datos } = saldo.instantanea();
    const persona = this.personas.find(({ id: personaId }) => personaId === datos.trabajadorId);
    return {
      ...datos,
      id: id.valor,
      trabajadorNombre: persona?.nombre ?? '',
      trabajadorCodigo: persona?.codigo ?? '',
      fechaDeInicioDeLaRelacion: persona?.fechaDeInicio ?? '',
    };
  }
}
