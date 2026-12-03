import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { CajaDto, SolicitudDeCaja } from '../aplicacion/dto/caja.dto.js';
import type { FiltroDeTurnos, TurnoDto } from '../aplicacion/dto/turno.dto.js';
import type {
  ConsultasDeAccesosACajas,
  ConsultasDeCajas,
  ModoDeBloqueo,
  RepositorioDeCajas,
  UsuarioConAcceso,
} from '../aplicacion/puertos/puertos-de-cajas.js';
import type {
  AceptacionDeTurno,
  AutorizacionesDeTurno,
  ConsultasDeTurnos,
  RepositorioDeTurnos,
} from '../aplicacion/puertos/puertos-de-turnos.js';
import type { Caja, CajaId } from '../dominio/caja.js';
import type { FotoDeCierre } from '../dominio/foto-de-cierre.js';
import type { Turno } from '../dominio/turno.js';

const aDto = (caja: Caja): CajaDto => {
  const { id, empresaId, ...datos } = caja.instantanea();
  return { ...datos, id: id.valor, localidadNombre: null, bodegaNombre: null };
};

/** Guarda las cajas en memoria y responde tanto de repositorio como de consultas. */
export class CajasEnMemoria implements RepositorioDeCajas, ConsultasDeCajas {
  readonly registros = new Map<string, Caja>();
  readonly bloqueos: ModoDeBloqueo[] = [];

  async buscar(id: CajaId): Promise<Caja | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async bloquear(id: CajaId, modo: ModoDeBloqueo): Promise<Caja | null> {
    this.bloqueos.push(modo);
    return this.buscar(id);
  }

  async agregar(caja: Caja): Promise<void> {
    this.registros.set(caja.id.valor, caja);
  }

  async guardar(caja: Caja): Promise<void> {
    this.registros.set(caja.id.valor, caja);
  }

  async eliminar(caja: Caja): Promise<void> {
    this.registros.delete(caja.id.valor);
  }

  async exigirReferencias(_solicitud: Pick<SolicitudDeCaja, 'localidadId' | 'bodegaId'>): Promise<void> {}

  async listar(): Promise<CajaDto[]> {
    return [...this.registros.values()].map(aDto).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  async obtener(cajaId: string): Promise<CajaDto> {
    const caja = this.registros.get(cajaId);
    if (!caja) throw new RecursoNoEncontrado('La caja');
    return aDto(caja);
  }
}

/** Los accesos a las cajas: el creador queda asignado, como hace el disparador de la base de datos. */
export class AccesosACajasEnMemoria implements ConsultasDeAccesosACajas {
  readonly asignados = new Map<string, UsuarioConAcceso[]>();
  readonly miembros = new Set<string>();

  dar(cajaId: string, acceso: UsuarioConAcceso): void {
    this.asignados.set(cajaId, [...(this.asignados.get(cajaId) ?? []), acceso]);
    this.miembros.add(acceso.usuarioId);
  }

  async usuariosConAcceso(cajaId: string): Promise<UsuarioConAcceso[]> {
    return this.asignados.get(cajaId) ?? [];
  }

  async tieneAsignada(usuarioId: string, cajaId: string): Promise<boolean> {
    return (this.asignados.get(cajaId) ?? []).some((acceso) => acceso.usuarioId === usuarioId);
  }

  async trabajaEnLaEmpresa(usuarioId: string): Promise<boolean> {
    return this.miembros.has(usuarioId);
  }
}

const aDtoDeTurno = (turno: Turno, cajaNombre: string): TurnoDto => {
  const propias = turno.instantanea();
  return {
    id: propias.id.valor,
    cajaId: propias.cajaId,
    cajaNombre,
    numero: propias.numero,
    anioDeNumero: propias.anioDeNumero,
    responsableId: propias.responsableId,
    responsable: 'usuario',
    abiertoEn: '2026-11-20T12:00:00.000Z',
    cerradoEn: null,
    fechaDeOperacion: propias.fechaDeOperacion,
    fondoInicial: String(propias.fondoInicialEnCentavos / 100),
    estado: propias.estado,
  };
};

/** Los turnos en memoria. */
export class TurnosEnMemoria implements RepositorioDeTurnos, ConsultasDeTurnos {
  readonly registros: Turno[] = [];
  readonly fotos = new Map<string, FotoDeCierre>();
  readonly bloqueos: ModoDeBloqueo[] = [];

  async hayAbierto(cajaId: string): Promise<boolean> {
    return (await this.abiertoDeLaCaja(cajaId)) !== null;
  }

  async agregar(turno: Turno): Promise<void> {
    this.registros.push(turno);
  }

  async bloquear(turnoId: string, modo: ModoDeBloqueo): Promise<Turno | null> {
    this.bloqueos.push(modo);
    return this.registros.find((turno) => turno.id.valor === turnoId) ?? null;
  }

  async abiertoDeLaCaja(cajaId: string): Promise<Turno | null> {
    const abiertos = this.registros.filter(
      (t) => t.instantanea().cajaId === cajaId && t.instantanea().estado !== 'cerrado',
    );
    return abiertos[0] ?? null;
  }

  async ultimoDeLaCaja(cajaId: string): Promise<string | null> {
    const deLaCaja = this.registros.filter((turno) => turno.instantanea().cajaId === cajaId);
    return deLaCaja.at(-1)?.id.valor ?? null;
  }

  async guardarCierre(turno: Turno, foto: FotoDeCierre): Promise<void> {
    this.fotos.set(turno.id.valor, foto);
  }

  async guardarReapertura(turno: Turno): Promise<void> {
    this.fotos.delete(turno.id.valor);
  }

  async fotoDeCierre(turnoId: string): Promise<FotoDeCierre | null> {
    return this.fotos.get(turnoId) ?? null;
  }

  async listar(_filtro: FiltroDeTurnos): Promise<TurnoDto[]> {
    return this.registros.map((turno) => aDtoDeTurno(turno, 'Caja'));
  }

  async obtener(turnoId: string): Promise<TurnoDto> {
    const turno = this.registros.find((registro) => registro.id.valor === turnoId);
    if (!turno) throw new RecursoNoEncontrado('El turno');
    return aDtoDeTurno(turno, 'Caja');
  }
}

/** Las aceptaciones que existen; una se gasta una sola vez. */
export class AutorizacionesEnMemoria implements AutorizacionesDeTurno {
  readonly vigentes: AceptacionDeTurno[] = [];

  async consumirAceptacion(aceptacion: AceptacionDeTurno): Promise<boolean> {
    const posicion = this.vigentes.findIndex((vigente) => JSON.stringify(vigente) === JSON.stringify(aceptacion));
    if (posicion < 0) return false;
    this.vigentes.splice(posicion, 1);
    return true;
  }
}
