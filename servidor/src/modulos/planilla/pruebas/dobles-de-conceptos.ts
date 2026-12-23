import { devuelveDescuento } from '../dominio/naturalezas.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ConceptoDto } from '../aplicacion/dto/concepto.dto.js';
import type { ConsultasConceptos } from '../aplicacion/puertos/consultas-conceptos.js';
import type { RepositorioConceptos } from '../aplicacion/puertos/repositorio-conceptos.js';
import { advertenciasDeConcepto } from '../dominio/advertencias-de-concepto.js';
import { referenciasDeFormulas } from '../dominio/formula/referencias-de-formulas.js';
import type { Referencia } from '../dominio/ciclos-de-conceptos.js';
import type { Concepto, ConceptoId } from '../dominio/concepto.js';

function aDto(concepto: Concepto): ConceptoDto {
  const { id, empresaId, afectaciones, formula, ...propias } = concepto.instantanea();
  return {
    ...propias,
    ...afectaciones,
    id: id.valor,
    advertencias: advertenciasDeConcepto(propias.naturaleza, afectaciones),
  };
}

/** Guarda los conceptos en memoria y responde tanto de repositorio como de consultas. */
export class ConceptosEnMemoria implements RepositorioConceptos, ConsultasConceptos {
  private readonly registros = new Map<string, Concepto>();

  async buscar(id: ConceptoId): Promise<Concepto | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(concepto: Concepto): Promise<void> {
    this.registros.set(concepto.id.valor, concepto);
  }

  async guardar(concepto: Concepto): Promise<void> {
    this.registros.set(concepto.id.valor, concepto);
  }

  async eliminar(concepto: Concepto): Promise<void> {
    this.registros.delete(concepto.id.valor);
  }

  /** Como la base de datos: lo que choca con la clave, el código o el nombre de uno existente no se agrega. */
  async sembrar(nuevos: readonly Concepto[]): Promise<void> {
    const existentes = [...this.registros.values()].map((c) => c.instantanea());
    for (const concepto of nuevos) {
      const { claveDeSistema, codigo, nombre } = concepto.instantanea();
      const choca = existentes.some(
        (e) => e.claveDeSistema === claveDeSistema || e.codigo === codigo || e.nombre === nombre,
      );
      if (!choca) this.registros.set(concepto.id.valor, concepto);
    }
  }

  async contarDeSistema(): Promise<number> {
    return [...this.registros.values()].filter((concepto) => concepto.esDeSistema).length;
  }

  async identidades() {
    return [...this.registros.values()].map((concepto) => concepto.instantanea());
  }

  async contar(): Promise<number> {
    return this.registros.size;
  }

  async existenTodos(ids: readonly string[]): Promise<boolean> {
    return ids.every((id) => this.registros.has(id));
  }

  async algunoDevuelveDescuento(ids: readonly string[]): Promise<boolean> {
    return ids.some((id) => devuelveDescuento(this.registros.get(id)?.instantanea().naturaleza ?? ''));
  }

  async idsPorCodigo(codigos: readonly string[]): Promise<Map<string, string>> {
    const filas = [...this.registros.values()].map((c) => c.instantanea());
    return new Map(filas.filter((f) => codigos.includes(f.codigo)).map((f) => [f.codigo, f.id.valor]));
  }

  async referencias(): Promise<Referencia[]> {
    return [...(await this.referenciasDeBases()), ...this.referenciasDeFormulas()];
  }

  async esBaseDeOtro(id: ConceptoId): Promise<boolean> {
    return (await this.referencias()).some(({ base }) => base === id.valor);
  }

  async esUsadoEnFormulas(id: ConceptoId): Promise<boolean> {
    return this.referenciasDeFormulas().some(({ base }) => base === id.valor);
  }

  private async referenciasDeBases(): Promise<Referencia[]> {
    return [...this.registros.values()].flatMap((concepto) => {
      const { id, conceptosBaseIds } = concepto.instantanea();
      return conceptosBaseIds.map((base) => ({ concepto: id.valor, base }));
    });
  }

  private referenciasDeFormulas(): Referencia[] {
    const filas = [...this.registros.values()].map((c) => c.instantanea());
    return referenciasDeFormulas(filas.map((f) => ({ id: f.id.valor, codigo: f.codigo, formula: f.formula })));
  }

  async listar(): Promise<ConceptoDto[]> {
    const porOrden = (a: ConceptoDto, b: ConceptoDto) =>
      a.ordenEnRecibo - b.ordenEnRecibo || a.nombre.localeCompare(b.nombre);
    return [...this.registros.values()].map(aDto).sort(porOrden);
  }

  async obtener(conceptoId: string): Promise<ConceptoDto> {
    const concepto = this.registros.get(conceptoId);
    if (!concepto) throw new RecursoNoEncontrado('El concepto');
    return aDto(concepto);
  }
}
