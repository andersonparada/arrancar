import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ConceptoDePuestoDto, PuestoDto } from '../aplicacion/dto/puesto.dto.js';
import type { ConsultasDeConceptosDelPuesto } from '../aplicacion/puertos/consultas-de-conceptos-del-puesto.js';
import type { ConsultasPuestos } from '../aplicacion/puertos/consultas-puestos.js';
import type { RepositorioPuestos } from '../aplicacion/puertos/repositorio-puestos.js';
import { conceptosDeSistemaDelPuesto } from '../dominio/conceptos-de-sistema-del-puesto.js';
import { CONCEPTOS_DE_LEY } from '../dominio/conceptos-de-ley.js';
import type { InformacionDeConcepto } from '../dominio/conceptos-de-puesto.js';
import type { Puesto, PuestoId } from '../dominio/puesto.js';

/** El catálogo de conceptos de la empresa, en memoria. */
export class ConceptosEnMemoria implements ConsultasDeConceptosDelPuesto {
  constructor(readonly catalogo: InformacionDeConcepto[] = []) {}

  async porIds(ids: readonly string[]): Promise<InformacionDeConcepto[]> {
    return this.catalogo.filter(({ id }) => ids.includes(id));
  }

  async porClaves(claves: readonly string[]): Promise<InformacionDeConcepto[]> {
    return this.catalogo.filter(({ claveDeSistema }) => claveDeSistema !== null && claves.includes(claveDeSistema));
  }
}

/** Los departamentos que ve el operador de prueba: su nombre y si están activos. */
export type DepartamentosDePrueba = Map<string, { nombre: string; activo: boolean }>;

/** Guarda los puestos en memoria y responde tanto de repositorio como de consultas (con todos los montos). */
export class PuestosEnMemoria implements RepositorioPuestos, ConsultasPuestos {
  private readonly registros = new Map<string, Puesto>();

  constructor(
    private readonly conceptos: ConceptosEnMemoria,
    private readonly departamentos: DepartamentosDePrueba = new Map(),
  ) {}

  async buscar(id: PuestoId): Promise<Puesto | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(puesto: Puesto): Promise<void> {
    this.registros.set(puesto.id.valor, puesto);
  }

  async guardar(puesto: Puesto): Promise<void> {
    this.registros.set(puesto.id.valor, puesto);
  }

  async eliminar(puesto: Puesto): Promise<void> {
    this.registros.delete(puesto.id.valor);
  }

  async listar(): Promise<PuestoDto[]> {
    const porNombre = (a: PuestoDto, b: PuestoDto) => a.nombre.localeCompare(b.nombre);
    return [...this.registros.values()].map((puesto) => this.aDto(puesto)).sort(porNombre);
  }

  async obtener(puestoId: string): Promise<PuestoDto> {
    const puesto = this.registros.get(puestoId);
    if (!puesto) throw new RecursoNoEncontrado('El puesto');
    return this.aDto(puesto);
  }

  async departamentoEstaActivo(departamentoId: string): Promise<boolean> {
    const departamento = this.departamentos.get(departamentoId);
    if (!departamento) throw new RecursoNoEncontrado('El departamento');
    return departamento.activo;
  }

  private aDto(puesto: Puesto): PuestoDto {
    const { id, empresaId: _empresaId, conceptos, ...datos } = puesto.instantanea();
    return {
      ...datos,
      id: id.valor,
      departamentoNombre: this.departamentos.get(datos.departamentoId ?? '')?.nombre ?? null,
      conceptos: conceptos.map((concepto) => this.conceptoDto(concepto)),
      conceptosDeSistema: conceptosDeSistemaDelPuesto(datos),
    };
  }

  private conceptoDto({
    conceptoId,
    valor,
    cantidad,
  }: Omit<ConceptoDePuestoDto, 'codigo' | 'nombre' | 'formaDeCalculo'>) {
    const info = this.conceptos.catalogo.find(({ id }) => id === conceptoId);
    return {
      conceptoId,
      valor,
      cantidad,
      codigo: info?.codigo ?? '',
      nombre: info?.nombre ?? '',
      formaDeCalculo: info?.formaDeCalculo ?? 'monto_fijo',
    } satisfies ConceptoDePuestoDto;
  }
}

/** El catálogo de ley de una empresa de prueba: el id de cada concepto es `id-<clave de sistema>`. */
export function catalogoDeLeyDePrueba(): InformacionDeConcepto[] {
  return CONCEPTOS_DE_LEY.map(({ claveDeSistema, datos }) => ({
    id: `id-${claveDeSistema}`,
    codigo: datos.codigo,
    nombre: datos.nombre,
    tipo: datos.tipo,
    naturaleza: datos.naturaleza,
    formaDeCalculo: datos.formaDeCalculo,
    claveDeSistema,
    activo: datos.activo,
  }));
}
