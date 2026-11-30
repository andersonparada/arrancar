import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { MedioDePagoDto } from '../aplicacion/dto/medio-de-pago.dto.js';
import type { ConsultasMediosDePago } from '../aplicacion/puertos/consultas-medios-de-pago.js';
import type { RepositorioMediosDePago } from '../aplicacion/puertos/repositorio-medios-de-pago.js';
import type { MedioDePago, MedioDePagoId } from '../dominio/medio-de-pago.js';

function aDto(medioDePago: MedioDePago): MedioDePagoDto {
  const { id, empresaId, ...datos } = medioDePago.instantanea();
  return { ...datos, id: id.valor };
}

/** Guarda los medios de pago en memoria y responde tanto de repositorio como de consultas. */
export class MediosDePagoEnMemoria implements RepositorioMediosDePago, ConsultasMediosDePago {
  private readonly registros = new Map<string, MedioDePago>();

  async buscar(id: MedioDePagoId): Promise<MedioDePago | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(medioDePago: MedioDePago): Promise<void> {
    this.registros.set(medioDePago.id.valor, medioDePago);
  }

  async guardar(medioDePago: MedioDePago): Promise<void> {
    this.registros.set(medioDePago.id.valor, medioDePago);
  }

  async eliminar(medioDePago: MedioDePago): Promise<void> {
    this.registros.delete(medioDePago.id.valor);
  }

  async haySembrados(): Promise<boolean> {
    return [...this.registros.values()].some((medio) => medio.instantanea().claveDeSistema !== null);
  }

  async sembrar(medios: readonly MedioDePago[]): Promise<void> {
    for (const medio of medios) this.registros.set(medio.id.valor, medio);
  }

  async listar(): Promise<MedioDePagoDto[]> {
    const porNombre = (a: MedioDePagoDto, b: MedioDePagoDto) => String(a.nombre).localeCompare(String(b.nombre));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(medioDePagoId: string): Promise<MedioDePagoDto> {
    const medioDePago = this.registros.get(medioDePagoId);
    if (!medioDePago) throw new RecursoNoEncontrado('El medio de pago');
    return aDto(medioDePago);
  }
}
