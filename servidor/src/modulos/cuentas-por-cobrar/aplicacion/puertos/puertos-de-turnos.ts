import type { Turno } from '../../dominio/turno.js';
import type { FiltroDeTurnos, TurnoDto } from '../dto/turno.dto.js';

/** Guarda los turnos y dice si una caja tiene uno abierto. */
export interface RepositorioDeTurnos {
  hayAbierto(cajaId: string): Promise<boolean>;
  /** @throws ValorUnicoRepetido si otra persona abrió el turno de la caja al mismo tiempo. */
  agregar(turno: Turno): Promise<void>;
}

/** Lecturas de turnos para pantallas: solo los de las cajas que el operador ve. */
export interface ConsultasDeTurnos {
  listar(filtro: FiltroDeTurnos): Promise<TurnoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no ve su caja. */
  obtener(turnoId: string): Promise<TurnoDto>;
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
