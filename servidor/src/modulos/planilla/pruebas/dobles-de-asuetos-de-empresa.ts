import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { AsuetoDeEmpresaDto } from '../aplicacion/dto/asueto-de-empresa.dto.js';
import type { ConsultasAsuetosDeEmpresa } from '../aplicacion/puertos/consultas-asuetos-de-empresa.js';
import type { RepositorioAsuetosDeEmpresa } from '../aplicacion/puertos/repositorio-asuetos-de-empresa.js';
import type { AsuetoDeEmpresa, AsuetoDeEmpresaId } from '../dominio/asueto-de-empresa.js';

/** Las localidades que ve el operador de prueba: el id y si están activas. */
export type LocalidadesDePrueba = Map<string, boolean>;

/** Guarda los asuetos de la empresa en memoria y responde tanto de repositorio como de consultas. */
export class AsuetosDeEmpresaEnMemoria implements RepositorioAsuetosDeEmpresa, ConsultasAsuetosDeEmpresa {
  private readonly registros = new Map<string, AsuetoDeEmpresa>();
  /** Los ids que la prueba da por registrados hace más de un año. */
  readonly antiguos = new Set<string>();
  /** Los ids que una planilla aprobada ya pagó. */
  readonly usados = new Set<string>();
  /** Las fechas ancla de quienes ganan por día. */
  anclas: string[] = [];

  constructor(private readonly localidades: LocalidadesDePrueba = new Map()) {}

  async buscar(id: AsuetoDeEmpresaId): Promise<AsuetoDeEmpresa | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void> {
    this.registros.set(asuetoDeEmpresa.id.valor, asuetoDeEmpresa);
  }

  async guardar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void> {
    this.registros.set(asuetoDeEmpresa.id.valor, asuetoDeEmpresa);
  }

  async eliminar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void> {
    this.registros.delete(asuetoDeEmpresa.id.valor);
  }

  async listar(): Promise<AsuetoDeEmpresaDto[]> {
    const porNombre = (a: AsuetoDeEmpresaDto, b: AsuetoDeEmpresaDto) => a.nombre.localeCompare(b.nombre);
    return [...this.registros.values()].map((asueto) => this.aDto(asueto)).sort(porNombre);
  }

  async obtener(asuetoDeEmpresaId: string): Promise<AsuetoDeEmpresaDto> {
    const asuetoDeEmpresa = this.registros.get(asuetoDeEmpresaId);
    if (!asuetoDeEmpresa) throw new RecursoNoEncontrado('El asueto de la empresa');
    return this.aDto(asuetoDeEmpresa);
  }

  async tieneMasDeUnAnio(asuetoDeEmpresaId: string): Promise<boolean> {
    return this.antiguos.has(asuetoDeEmpresaId);
  }

  async usadoEnPlanilla(asuetoDeEmpresaId: string): Promise<boolean> {
    return this.usados.has(asuetoDeEmpresaId);
  }

  /** El último día ya pagado de cada asueto. */
  readonly ultimosPagados = new Map<string, string>();

  async ultimoDiaPagado(asuetoDeEmpresaId: string): Promise<string | null> {
    return this.ultimosPagados.get(asuetoDeEmpresaId) ?? null;
  }

  /** Las fiestas locales, por fecha. */
  readonly fiestas = new Map<string, string>();

  async fiestaLocalEn(_localidadId: string | null, fecha: string): Promise<string | null> {
    return this.fiestas.get(fecha) ?? null;
  }

  async anclasDeQuienGanaPorDia(): Promise<string[]> {
    return this.anclas;
  }

  inactivoDesde(asuetoDeEmpresaId: string): string | null | undefined {
    return this.registros.get(asuetoDeEmpresaId)?.instantanea().inactivoDesde;
  }

  async localidadEstaActiva(localidadId: string): Promise<boolean> {
    const activa = this.localidades.get(localidadId);
    if (activa === undefined) throw new RecursoNoEncontrado('La localidad');
    return activa;
  }

  private aDto(asuetoDeEmpresa: AsuetoDeEmpresa): AsuetoDeEmpresaDto {
    const { id, empresaId, inactivoDesde, ...datos } = asuetoDeEmpresa.instantanea();
    return {
      ...datos,
      id: id.valor,
      localidadNombre: datos.localidadId ? `Localidad ${datos.localidadId.slice(0, 4)}` : null,
    };
  }
}
