import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { SolicitudDto } from '../aplicacion/dto/solicitud.dto.js';
import type { FiltroDeSolicitudes, SolicitudDetalladaDto } from '../aplicacion/dto/solicitud-detallada.dto.js';
import type { ConsultasDeAprobadores } from '../aplicacion/puertos/consultas-de-aprobadores.js';
import type {
  ConsultasDeSolicitudes,
  RepositorioDeSolicitudes,
} from '../aplicacion/puertos/repositorio-de-solicitudes.js';
import type { Solicitud } from '../dominio/solicitud.js';

function aDto(solicitud: Solicitud): SolicitudDto {
  const { id, empresaId, resueltaEn, ejecutadaEn, solicitadaPor: _solicitadaPor, ...datos } = solicitud.instantanea();
  return {
    ...datos,
    id: id.valor,
    terceroNombre: null,
    resueltaEn: resueltaEn?.toISOString() ?? null,
    ejecutadaEn: ejecutadaEn?.toISOString() ?? null,
  };
}

/** Guarda las solicitudes en memoria y responde tanto de repositorio como de consultas. Los nombres son los ids. */
export class SolicitudesEnMemoria implements RepositorioDeSolicitudes, ConsultasDeSolicitudes {
  readonly registros = new Map<string, Solicitud>();
  readonly aprobaciones = new Map<string, string[]>();
  /** Quién solicitó cada una: en la base lo pone `creado_por`; aquí lo fija la prueba. */
  readonly solicitantes = new Map<string, string>();
  sinReferencia = 0;

  async agregar(solicitud: Solicitud): Promise<void> {
    this.registros.set(solicitud.id.valor, solicitud);
  }

  async bloquear(solicitudId: string): Promise<Solicitud | null> {
    return this.registros.get(solicitudId) ?? null;
  }

  async guardar(solicitud: Solicitud): Promise<void> {
    this.registros.set(solicitud.id.valor, solicitud);
  }

  async aprobadoresDe(solicitudId: string): Promise<string[]> {
    return [...(this.aprobaciones.get(solicitudId) ?? [])];
  }

  async agregarAprobacion(solicitudId: string, usuarioId: string): Promise<void> {
    this.aprobaciones.set(solicitudId, [...(this.aprobaciones.get(solicitudId) ?? []), usuarioId]);
  }

  async obtener(solicitudId: string): Promise<SolicitudDto> {
    const solicitud = this.registros.get(solicitudId);
    if (!solicitud) throw new RecursoNoEncontrado('La solicitud');
    return aDto(solicitud);
  }

  async detallada(solicitudId: string): Promise<SolicitudDetalladaDto> {
    const dto = await this.obtener(solicitudId);
    const solicitadaPor =
      this.solicitantes.get(solicitudId) ?? this.registros.get(solicitudId)!.instantanea().solicitadaPor ?? '';
    return {
      ...dto,
      solicitadaPor,
      solicitadaPorNombre: solicitadaPor,
      solicitadaEn: '2026-11-24T12:00:00.000Z',
      cuentaBancariaNombre: dto.cuentaBancariaId,
      cuentaDestinoNombre: dto.cuentaDestinoId,
      conceptoNombre: dto.conceptoId,
      resueltaPorNombre: dto.resueltaPor,
      aprobaciones: (this.aprobaciones.get(solicitudId) ?? []).map((usuarioId) => ({
        usuarioId,
        usuarioNombre: usuarioId,
        aprobadaEn: '2026-11-24T13:00:00.000Z',
      })),
      movimientoAnulado: false,
    };
  }

  async listar(
    filtro: FiltroDeSolicitudes & { usuarioId: string },
  ): Promise<{ solicitudes: SolicitudDetalladaDto[]; total: number }> {
    const todas = await Promise.all([...this.registros.keys()].map((id) => this.detallada(id)));
    const solicitudes = todas.filter((s) => !filtro.estado || s.estado === filtro.estado);
    return { solicitudes, total: solicitudes.length };
  }

  async contarSinReferencia(_dias: number): Promise<number> {
    return this.sinReferencia;
  }
}

/** Cuántos usuarios pueden aprobar, según la prueba. */
export class AprobadoresFijos implements ConsultasDeAprobadores {
  constructor(public cantidad = 1) {}

  async contarQuePuedenAprobar(): Promise<number> {
    return this.cantidad;
  }
}
