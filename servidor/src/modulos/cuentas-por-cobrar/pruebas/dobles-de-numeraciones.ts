import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { NumeracionRegistradaDto } from '../aplicacion/dto/numeracion.dto.js';
import type {
  AccesoACajas,
  ConsultasNumeraciones,
  DestinoDeNumeracion,
  ReferenciasDeNumeracion,
  RepositorioNumeraciones,
} from '../aplicacion/puertos/puertos-de-numeraciones.js';
import type { NumeracionDeControl, NumeracionId } from '../dominio/numeracion-de-control.js';

function aDto(numeracion: NumeracionDeControl): NumeracionRegistradaDto {
  const { id, empresaId, ...datos } = numeracion.instantanea();
  return { ...datos, id: id.valor, formaNombre: null, cajaNombre: null };
}

/** Guarda las numeraciones en memoria y responde tanto de repositorio como de consultas. */
export class NumeracionesEnMemoria implements RepositorioNumeraciones, ConsultasNumeraciones {
  readonly registros = new Map<string, NumeracionDeControl>();
  /** Ids de las numeraciones con documentos, para probar lo que ya no cambia. */
  readonly conDocumentos = new Set<string>();

  async buscarParaActualizar(id: NumeracionId): Promise<NumeracionDeControl | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(numeracion: NumeracionDeControl): Promise<void> {
    this.registros.set(numeracion.id.valor, numeracion);
  }

  async guardar(numeracion: NumeracionDeControl): Promise<void> {
    this.registros.set(numeracion.id.valor, numeracion);
  }

  async eliminar(numeracion: NumeracionDeControl): Promise<void> {
    this.registros.delete(numeracion.id.valor);
  }

  async existePrefijo(prefijo: string, exceptoId: NumeracionId | null): Promise<boolean> {
    return [...this.registros.values()].some(
      (n) => n.instantanea().prefijo === prefijo && n.id.valor !== exceptoId?.valor,
    );
  }

  async hayActiva(destino: DestinoDeNumeracion, exceptoId: NumeracionId | null): Promise<boolean> {
    return [...this.registros.values()].some((numeracion) => {
      const { documento, formaId, cajaId, activa } = numeracion.instantanea();
      const igual = documento === destino.documento && formaId === destino.formaId && cajaId === destino.cajaId;
      return activa && igual && numeracion.id.valor !== exceptoId?.valor;
    });
  }

  async enUso(id: NumeracionId): Promise<boolean> {
    return this.conDocumentos.has(id.valor);
  }

  async deLaForma(formaId: string): Promise<NumeracionDeControl[]> {
    return [...this.registros.values()].filter((n) => n.instantanea().formaId === formaId);
  }

  async listar(): Promise<NumeracionRegistradaDto[]> {
    return [...this.registros.values()].map(aDto).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  async obtener(numeracionId: string): Promise<NumeracionRegistradaDto> {
    const numeracion = this.registros.get(numeracionId);
    if (!numeracion) throw new RecursoNoEncontrado('La numeración de control');
    return aDto(numeracion);
  }
}

/** Cajas en memoria: las que existen y a quién está asignada cada una. */
export class CajasEnMemoria implements AccesoACajas, ReferenciasDeNumeracion {
  readonly cajas = new Set<string>();
  readonly asignaciones = new Map<string, string[]>();
  readonly formas = new Map<string, 'control' | 'formal'>();

  async existe(cajaId: string): Promise<boolean> {
    return this.cajas.has(cajaId);
  }

  async asignadasA(usuarioId: string): Promise<string[]> {
    return this.asignaciones.get(usuarioId) ?? [];
  }

  async claseDeForma(formaId: string): Promise<'control' | 'formal' | null> {
    return this.formas.get(formaId) ?? null;
  }
}
