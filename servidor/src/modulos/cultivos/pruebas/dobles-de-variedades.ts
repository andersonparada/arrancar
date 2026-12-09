import { RecursoDuplicado, RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { VariedadDto } from '../aplicacion/dto/variedad.dto.js';
import type { ConsultasVariedades } from '../aplicacion/puertos/consultas-variedades.js';
import type { RepositorioVariedades } from '../aplicacion/puertos/repositorio-variedades.js';
import type { Variedad, VariedadId } from '../dominio/variedad.js';

function aDto(variedad: Variedad): VariedadDto {
  const { id, cultivoId, nombre, activo } = variedad.instantanea();
  return { id: id.valor, cultivoId: cultivoId.valor, nombre, activo };
}

/** Guarda las variedades en memoria y responde tanto de repositorio como de consultas. */
export class VariedadesEnMemoria implements RepositorioVariedades, ConsultasVariedades {
  private readonly registros = new Map<string, Variedad>();

  constructor(private readonly cultivosExistentes: readonly string[]) {}

  async buscar(id: VariedadId) {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(variedad: Variedad) {
    const { cultivoId, nombre } = variedad.instantanea();
    const repetida = [...this.registros.values()].some((otra) => {
      const datos = otra.instantanea();
      return datos.cultivoId.valor === cultivoId.valor && datos.nombre.toLowerCase() === nombre.toLowerCase();
    });
    if (repetida) throw new RecursoDuplicado('La variedad');
    this.registros.set(variedad.id.valor, variedad);
  }

  async guardar(variedad: Variedad) {
    this.registros.set(variedad.id.valor, variedad);
  }

  private readonly enUsoIds = new Set<string>();

  /** Simula que otros registros dependen de la variedad. */
  marcarEnUso(id: string): void {
    this.enUsoIds.add(id);
  }

  async eliminar(id: VariedadId) {
    this.registros.delete(id.valor);
  }

  async enUso(id: VariedadId) {
    return this.enUsoIds.has(id.valor);
  }

  async listarDeCultivo(cultivoId: string) {
    await this.exigirCultivo(cultivoId);
    return [...this.registros.values()]
      .map(aDto)
      .filter((variedad) => variedad.cultivoId === cultivoId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  async listarTodas() {
    return [...this.registros.values()].map((variedad) => ({
      ...aDto(variedad),
      cultivoNombre: `Cultivo ${variedad.instantanea().cultivoId.valor}`,
    }));
  }

  async obtener(cultivoId: string, variedadId: string) {
    const variedad = this.registros.get(variedadId);
    if (!variedad || variedad.instantanea().cultivoId.valor !== cultivoId) throw new RecursoNoEncontrado('La variedad');
    return aDto(variedad);
  }

  async exigirCultivo(cultivoId: string) {
    if (!this.cultivosExistentes.includes(cultivoId)) throw new RecursoNoEncontrado('El cultivo');
  }
}
