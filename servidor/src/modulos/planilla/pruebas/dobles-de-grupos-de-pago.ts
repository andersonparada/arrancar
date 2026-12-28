import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { GrupoDePagoDto } from '../aplicacion/dto/grupo-de-pago.dto.js';
import type { ConsultasGruposDePago } from '../aplicacion/puertos/consultas-grupos-de-pago.js';
import type { RepositorioGruposDePago } from '../aplicacion/puertos/repositorio-grupos-de-pago.js';
import { diaDeDescansoDe } from '../dominio/calculo/calendario-de-calculo.js';
import type { GrupoDePago, GrupoDePagoId } from '../dominio/grupo-de-pago.js';

function aDto(grupoDePago: GrupoDePago): GrupoDePagoDto {
  const { id, empresaId, ...datos } = grupoDePago.instantanea();
  return { ...datos, id: id.valor, diaDeDescanso: diaDeDescansoDe(datos.fechaAncla) };
}

/** Guarda los grupos de pago en memoria y responde tanto de repositorio como de consultas. */
export class GruposDePagoEnMemoria implements RepositorioGruposDePago, ConsultasGruposDePago {
  private readonly registros = new Map<string, GrupoDePago>();
  /** Localidades de las condiciones de cada grupo, para probar el cambio de localidad. */
  readonly localidadesDeCondiciones = new Map<string, string[]>();

  async buscar(id: GrupoDePagoId): Promise<GrupoDePago | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(grupoDePago: GrupoDePago): Promise<void> {
    this.registros.set(grupoDePago.id.valor, grupoDePago);
  }

  async guardar(grupoDePago: GrupoDePago): Promise<void> {
    this.registros.set(grupoDePago.id.valor, grupoDePago);
  }

  async eliminar(grupoDePago: GrupoDePago): Promise<void> {
    this.registros.delete(grupoDePago.id.valor);
  }

  async listar(): Promise<GrupoDePagoDto[]> {
    const porNombre = (a: GrupoDePagoDto, b: GrupoDePagoDto) => String(a.codigo).localeCompare(String(b.codigo));
    return [...this.registros.values()].map(aDto).sort(porNombre);
  }

  async obtener(grupoDePagoId: string): Promise<GrupoDePagoDto> {
    const grupoDePago = this.registros.get(grupoDePagoId);
    if (!grupoDePago) throw new RecursoNoEncontrado('El grupo de pago');
    return aDto(grupoDePago);
  }

  /** Los grupos que ya tienen la semana usada (una planilla calculada o vacaciones registradas). */
  readonly conSemanaUsada = new Set<string>();

  async semanaYaUsada(grupoDePagoId: string): Promise<boolean> {
    return this.conSemanaUsada.has(grupoDePagoId);
  }

  async hayCondicionesDeOtraLocalidad(grupoDePagoId: string, localidadId: string): Promise<boolean> {
    return (this.localidadesDeCondiciones.get(grupoDePagoId) ?? []).some((otra) => otra !== localidadId);
  }
}
