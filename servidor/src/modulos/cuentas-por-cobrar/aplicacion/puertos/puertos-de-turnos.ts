import type { FotoDeCierre } from '../../dominio/foto-de-cierre.js';
import type { Turno } from '../../dominio/turno.js';
import type { FiltroDeTurnos, TurnoDto } from '../dto/turno.dto.js';
import type { ModoDeBloqueo } from './puertos-de-cajas.js';

/** Guarda los turnos y dice si una caja tiene uno abierto. */
export interface RepositorioDeTurnos {
  hayAbierto(cajaId: string): Promise<boolean>;
  /** @throws ValorUnicoRepetido si otra persona abrió el turno de la caja al mismo tiempo. */
  agregar(turno: Turno): Promise<void>;
  /**
   * Busca el turno y toma su bloqueo hasta el fin de la transacción: `compartir` para registrar lo que cae en él y
   * `actualizar` para cerrarlo o reabrirlo, así nada entra a un turno que se está cerrando (§9.5).
   */
  bloquear(turnoId: string, modo: ModoDeBloqueo): Promise<Turno | null>;
  /** El turno abierto de la caja, si lo hay. */
  abiertoDeLaCaja(cajaId: string): Promise<Turno | null>;
  /** El turno más reciente de la caja, abierto o cerrado; solo ese se puede reabrir. */
  ultimoDeLaCaja(cajaId: string): Promise<string | null>;
  /** Pasa el turno a cerrado con su foto de totales. */
  guardarCierre(turno: Turno, foto: FotoDeCierre): Promise<void>;
  /** Vuelve el turno a abierto y borra su foto. */
  guardarReapertura(turno: Turno): Promise<void>;
}

/** Lecturas de turnos para pantallas: solo los de las cajas que el operador ve. */
export interface ConsultasDeTurnos {
  listar(filtro: FiltroDeTurnos): Promise<TurnoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  obtener(turnoId: string): Promise<TurnoDto>;
  /** Los totales guardados al cerrar; nulo si el turno está abierto. @throws RecursoNoEncontrado si no lo ve. */
  fotoDeCierre(turnoId: string): Promise<FotoDeCierre | null>;
}

/** La operación a la que se liga la aceptación de quien responderá por el turno. */
export interface AceptacionDeTurno {
  autorizacionId: string;
  cajaId: string;
  /** Quien aceptó: el responsable. */
  autorizadaPor: string;
  /** Quien pidió abrir el turno. */
  solicitadaPor: string;
  /** sha-256 de la operación (caja, responsable y fondo). */
  hashDeOperacion: string;
}

/** Las autorizaciones de una segunda persona (§4.8); aquí solo se consumen. */
export interface AutorizacionesDeTurno {
  /**
   * Gasta la autorización (un solo uso) si es de `aceptar_turno`, de esa caja, de esas personas y de esa operación, y no ha
   * vencido.
   * @returns `false` si no existe, no coincide, ya se usó o venció.
   */
  consumirAceptacion(aceptacion: AceptacionDeTurno): Promise<boolean>;
}
