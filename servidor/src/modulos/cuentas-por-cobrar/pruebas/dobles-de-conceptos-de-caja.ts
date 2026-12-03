import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ConceptoDeCajaDto } from '../aplicacion/dto/concepto-de-caja.dto.js';
import type { ConsultasConceptosDeCaja } from '../aplicacion/puertos/consultas-conceptos-de-caja.js';
import type { RepositorioConceptosDeCaja } from '../aplicacion/puertos/repositorio-conceptos-de-caja.js';
import type { ConceptoDeCaja, ConceptoDeCajaId } from '../dominio/concepto-de-caja.js';

function aDto(conceptoDeCaja: ConceptoDeCaja): ConceptoDeCajaDto {
  const { id, empresaId, ...datos } = conceptoDeCaja.instantanea();
  return { ...datos, id: id.valor };
}

/** Guarda los conceptos de caja en memoria y responde tanto de repositorio como de consultas. */
export class ConceptosDeCajaEnMemoria implements RepositorioConceptosDeCaja, ConsultasConceptosDeCaja {
  private readonly registros = new Map<string, ConceptoDeCaja>();

  async buscar(id: ConceptoDeCajaId): Promise<ConceptoDeCaja | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(conceptoDeCaja: ConceptoDeCaja): Promise<void> {
    this.registros.set(conceptoDeCaja.id.valor, conceptoDeCaja);
  }

  async guardar(conceptoDeCaja: ConceptoDeCaja): Promise<void> {
    this.registros.set(conceptoDeCaja.id.valor, conceptoDeCaja);
  }

  async eliminar(conceptoDeCaja: ConceptoDeCaja): Promise<void> {
    this.registros.delete(conceptoDeCaja.id.valor);
  }

  async hayAlguno(): Promise<boolean> {
    return this.registros.size > 0;
  }

  async sembrar(conceptos: readonly ConceptoDeCaja[]): Promise<void> {
    for (const concepto of conceptos) this.registros.set(concepto.id.valor, concepto);
  }

  async listar(): Promise<ConceptoDeCajaDto[]> {
    const porNombre = (a: ConceptoDeCajaDto, b: ConceptoDeCajaDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(conceptoDeCajaId: string): Promise<ConceptoDeCajaDto> {
    const conceptoDeCaja = this.registros.get(conceptoDeCajaId);
    if (!conceptoDeCaja) throw new RecursoNoEncontrado('El concepto de caja');
    return aDto(conceptoDeCaja);
  }
}
