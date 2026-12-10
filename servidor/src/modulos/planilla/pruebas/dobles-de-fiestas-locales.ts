import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { FiestaLocalDto } from '../aplicacion/dto/fiesta-local.dto.js';
import type { ConsultasFiestasLocales } from '../aplicacion/puertos/consultas-fiestas-locales.js';
import type { RepositorioFiestasLocales } from '../aplicacion/puertos/repositorio-fiestas-locales.js';
import type { FiestaLocal, FiestaLocalId } from '../dominio/fiesta-local.js';

/** Las localidades que ve el operador de prueba: el id y si están activas. */
export type LocalidadesDePrueba = Map<string, boolean>;

/** Guarda las fiestas locales en memoria y responde tanto de repositorio como de consultas. */
export class FiestasLocalesEnMemoria implements RepositorioFiestasLocales, ConsultasFiestasLocales {
  private readonly registros = new Map<string, FiestaLocal>();

  constructor(private readonly localidades: LocalidadesDePrueba = new Map()) {}

  async buscar(id: FiestaLocalId): Promise<FiestaLocal | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(fiestaLocal: FiestaLocal): Promise<void> {
    this.registros.set(fiestaLocal.id.valor, fiestaLocal);
  }

  async guardar(fiestaLocal: FiestaLocal): Promise<void> {
    this.registros.set(fiestaLocal.id.valor, fiestaLocal);
  }

  async eliminar(fiestaLocal: FiestaLocal): Promise<void> {
    this.registros.delete(fiestaLocal.id.valor);
  }

  async listar(): Promise<FiestaLocalDto[]> {
    const porNombre = (a: FiestaLocalDto, b: FiestaLocalDto) => a.nombre.localeCompare(b.nombre);
    return [...this.registros.values()].map((fiesta) => this.aDto(fiesta)).sort(porNombre);
  }

  async obtener(fiestaLocalId: string): Promise<FiestaLocalDto> {
    const fiestaLocal = this.registros.get(fiestaLocalId);
    if (!fiestaLocal) throw new RecursoNoEncontrado('La fiesta local');
    return this.aDto(fiestaLocal);
  }

  async localidadEstaActiva(localidadId: string): Promise<boolean> {
    const activa = this.localidades.get(localidadId);
    if (activa === undefined) throw new RecursoNoEncontrado('La localidad');
    return activa;
  }

  private aDto(fiestaLocal: FiestaLocal): FiestaLocalDto {
    const { id, empresaId, ...datos } = fiestaLocal.instantanea();
    return { ...datos, id: id.valor, localidadNombre: `Localidad ${datos.localidadId.slice(0, 4)}` };
  }
}
