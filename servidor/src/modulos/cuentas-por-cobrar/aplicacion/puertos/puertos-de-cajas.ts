import type { Caja, CajaId } from '../../dominio/caja.js';
import type { CajaDto, SolicitudDeCaja } from '../dto/caja.dto.js';

/** Cómo se bloquea la fila de la caja: para cambiarla o para que nadie la cambie mientras se abre un turno. */
export type ModoDeBloqueo = 'actualizar' | 'compartir';

/** Guarda y recupera las cajas para modificarlas. La seguridad por empresa y por alcance (RLS) limita lo que se ve. */
export interface RepositorioDeCajas {
  buscar(id: CajaId): Promise<Caja | null>;
  /** Como `buscar`, pero toma el bloqueo de la fila hasta el fin de la transacción. */
  bloquear(id: CajaId, modo: ModoDeBloqueo): Promise<Caja | null>;
  agregar(caja: Caja): Promise<void>;
  guardar(caja: Caja): Promise<void>;
  /** @throws RecursoEnUso si algo la usa (llave foránea). Sus accesos se borran con ella. */
  eliminar(caja: Caja): Promise<void>;
}

/** Lecturas para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasDeCajas {
  listar(): Promise<CajaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(cajaId: string): Promise<CajaDto>;
  /**
   * La localidad y la bodega elegidas deben existir y el operador debe verlas.
   * @throws RecursoNoEncontrado si alguna no existe o el operador no la ve.
   */
  exigirReferencias(solicitud: Pick<SolicitudDeCaja, 'localidadId' | 'bodegaId'>): Promise<void>;
}

/** Un usuario con acceso a una caja. */
export interface UsuarioConAcceso {
  usuarioId: string;
  /** Su nombre de usuario, para la auditoría. */
  usuario: string;
}

/** Lecturas de las asignaciones de cajas (`cuentas_por_cobrar.accesos_a_cajas`). */
export interface ConsultasDeAccesosACajas {
  /** Los usuarios asignados a la caja; vacío si el operador no la ve. */
  usuariosConAcceso(cajaId: string): Promise<UsuarioConAcceso[]>;
  /** Si el usuario tiene la caja asignada (no cuenta quien la ve por `ver-todas`). */
  tieneAsignada(usuarioId: string, cajaId: string): Promise<boolean>;
  /** Si el usuario trabaja en la empresa del operador. */
  trabajaEnLaEmpresa(usuarioId: string): Promise<boolean>;
}
