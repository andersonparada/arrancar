import type { RepositorioAnimales } from '../aplicacion/puertos/repositorio-animales.js';
import type { Especie } from '../dominio/especies.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type {
  DiagnosticoDto,
  FiltroDeEventosDeReproduccion,
  FiltroDePartos,
  PartoDto,
  ServicioDto,
} from '../aplicacion/dto/reproduccion.dto.js';
import type {
  ConsultasDeDiagnosticos,
  ConsultasDePartos,
  ConsultasDeServicios,
} from '../aplicacion/puertos/consultas-de-reproduccion.js';
import type {
  DiagnosticoGuardado,
  PartoGuardado,
  PartoVigente,
  RepositorioDiagnosticos,
  RepositorioPartos,
  RepositorioServicios,
  ServicioGuardado,
} from '../aplicacion/puertos/repositorio-de-reproduccion.js';
import type { Diagnostico, DiagnosticoId } from '../dominio/diagnostico.js';
import type { Lactancia } from '../dominio/lactancia.js';
import type { Parto, PartoId } from '../dominio/parto.js';
import type { Servicio, ServicioId } from '../dominio/servicio.js';

/** Los servicios de la prueba, en un mapa. `registradoPor` hace de usuario de la transacción. Chocan por clave de captura. */
export class ServiciosEnMemoria implements RepositorioServicios, ConsultasDeServicios {
  private readonly registros = new Map<string, ServicioGuardado>();

  constructor(
    public registradoPor: string | null = null,
    private readonly animales: RepositorioAnimales | null = null,
  ) {}

  get cantidad(): number {
    return this.registros.size;
  }

  async especieDelToro(id: ServicioId): Promise<Especie | null> {
    const toroId = this.registros.get(id.valor)?.servicio.instantanea().toroId ?? null;
    if (toroId === null) return null;
    const toro = await this.animales?.buscar(Identificador.desde(toroId));
    return toro?.instantanea().especie ?? null;
  }

  async buscar(id: ServicioId): Promise<Servicio | null> {
    return this.registros.get(id.valor)?.servicio ?? null;
  }

  async fechasDeLaHembra(hembraId: string): Promise<string[]> {
    return this.todos()
      .filter((s) => s.hembraId === hembraId)
      .map((s) => s.fecha);
  }

  async buscarPorClave(clave: string): Promise<ServicioGuardado | null> {
    return [...this.registros.values()].find((g) => g.servicio.instantanea().claveDeCaptura === clave) ?? null;
  }

  async agregar(servicio: Servicio): Promise<boolean> {
    const { id, claveDeCaptura } = servicio.instantanea();
    if (claveDeCaptura && (await this.buscarPorClave(claveDeCaptura))) return false;
    this.registros.set(id.valor, { servicio, registradoPor: this.registradoPor });
    return true;
  }

  async eliminar(servicio: Servicio): Promise<void> {
    this.registros.delete(servicio.id.valor);
  }

  async obtener(servicioId: string): Promise<ServicioDto> {
    const guardado = this.registros.get(servicioId);
    if (!guardado) throw new RecursoNoEncontrado('El servicio');
    return this.dto(guardado.servicio);
  }

  async listar({ hembraId, jornadaId }: FiltroDeEventosDeReproduccion): Promise<ServicioDto[]> {
    return this.todos().filter(
      (s) => (!hembraId || s.hembraId === hembraId) && (!jornadaId || s.jornadaId === jornadaId),
    );
  }

  async deLaJornada(jornadaId: string): Promise<ServicioDto[]> {
    return this.todos().filter((s) => s.jornadaId === jornadaId);
  }

  async deLaHembra(hembraId: string): Promise<ServicioDto[]> {
    return this.todos().filter((s) => s.hembraId === hembraId);
  }

  private todos(): ServicioDto[] {
    return [...this.registros.values()].map((g) => this.dto(g.servicio));
  }

  private dto(servicio: Servicio): ServicioDto {
    const { id, empresaId, claveDeCaptura, ...datos } = servicio.instantanea();
    return { ...datos, id: id.valor, arete: null, toroArete: null };
  }
}

/** Los diagnósticos de la prueba, en un mapa. */
export class DiagnosticosEnMemoria implements RepositorioDiagnosticos, ConsultasDeDiagnosticos {
  private readonly registros = new Map<string, DiagnosticoGuardado>();

  constructor(public registradoPor: string | null = null) {}

  async buscar(id: DiagnosticoId): Promise<Diagnostico | null> {
    return this.registros.get(id.valor)?.diagnostico ?? null;
  }

  async buscarPorClave(clave: string): Promise<DiagnosticoGuardado | null> {
    return [...this.registros.values()].find((g) => g.diagnostico.instantanea().claveDeCaptura === clave) ?? null;
  }

  async agregar(diagnostico: Diagnostico): Promise<boolean> {
    const { id, claveDeCaptura } = diagnostico.instantanea();
    if (claveDeCaptura && (await this.buscarPorClave(claveDeCaptura))) return false;
    this.registros.set(id.valor, { diagnostico, registradoPor: this.registradoPor });
    return true;
  }

  async eliminar(diagnostico: Diagnostico): Promise<void> {
    this.registros.delete(diagnostico.id.valor);
  }

  async obtener(diagnosticoId: string): Promise<DiagnosticoDto> {
    const guardado = this.registros.get(diagnosticoId);
    if (!guardado) throw new RecursoNoEncontrado('El diagnóstico');
    return this.dto(guardado.diagnostico);
  }

  async listar({ hembraId }: FiltroDeEventosDeReproduccion): Promise<DiagnosticoDto[]> {
    return this.todos().filter((d) => !hembraId || d.hembraId === hembraId);
  }

  async deLaJornada(jornadaId: string): Promise<DiagnosticoDto[]> {
    return this.todos().filter((d) => d.jornadaId === jornadaId);
  }

  async deLaHembra(hembraId: string): Promise<DiagnosticoDto[]> {
    return this.todos().filter((d) => d.hembraId === hembraId);
  }

  private todos(): DiagnosticoDto[] {
    return [...this.registros.values()].map((g) => this.dto(g.diagnostico));
  }

  private dto(diagnostico: Diagnostico): DiagnosticoDto {
    const { id, empresaId, claveDeCaptura, ...datos } = diagnostico.instantanea();
    return { ...datos, id: id.valor, arete: null };
  }
}

/** Los partos de la prueba, en un mapa; las crías de cada uno se anotan con `criasPorParto`. */
export class PartosEnMemoria implements RepositorioPartos, ConsultasDePartos {
  private readonly registros = new Map<string, Parto>();
  criasPorParto = new Map<string, string[]>();
  readonly lactanciasGuardadas: Lactancia[] = [];
  registradoPor: string | null = null;

  async bloquear(): Promise<void> {}

  async buscar(id: PartoId): Promise<Parto | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async buscarPorClave(claveDeCaptura: string): Promise<PartoGuardado | null> {
    const parto = [...this.registros.values()].find((p) => p.instantanea().claveDeCaptura === claveDeCaptura);
    return parto ? { parto, registradoPor: this.registradoPor } : null;
  }

  async agregar(parto: Parto): Promise<boolean> {
    const { claveDeCaptura } = parto.instantanea();
    if (claveDeCaptura && (await this.buscarPorClave(claveDeCaptura))) return false;
    this.registros.set(parto.id.valor, parto);
    return true;
  }

  async guardar(parto: Parto): Promise<void> {
    this.registros.set(parto.id.valor, parto);
  }

  async vigentesDeLaMadre(madreId: string): Promise<PartoVigente[]> {
    return this.dtos()
      .filter((p) => p.madreId === madreId && p.estado === 'vigente')
      .map(({ fecha, tipo }) => ({ fecha, tipo }));
  }

  async criasDelParto(partoId: string): Promise<string[]> {
    return this.criasPorParto.get(partoId) ?? [];
  }

  async obtener(partoId: string): Promise<PartoDto> {
    const parto = this.registros.get(partoId);
    if (!parto) throw new RecursoNoEncontrado('El parto');
    return this.dto(parto);
  }

  async listar({ madreId }: FiltroDePartos): Promise<PartoDto[]> {
    return this.dtos().filter((p) => !madreId || p.madreId === madreId);
  }

  async deLaMadre(madreId: string): Promise<PartoDto[]> {
    return this.dtos().filter((p) => p.madreId === madreId);
  }

  async lactanciasDeLaHembra(hembraId: string): Promise<Lactancia[]> {
    return this.lactanciasGuardadas.filter((l) => l.hembraId === hembraId);
  }

  private dtos(): PartoDto[] {
    return [...this.registros.values()].map((p) => this.dto(p));
  }

  private dto(parto: Parto): PartoDto {
    const { id, empresaId, anuladoPor, anuladoEn, ...datos } = parto.instantanea();
    return { ...datos, id: id.valor, arete: null, anuladoEn: anuladoEn?.toISOString() ?? null };
  }
}
