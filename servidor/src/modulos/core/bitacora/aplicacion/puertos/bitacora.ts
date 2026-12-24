import type { EntradaDeBitacoraDto } from '../dto/entrada-de-bitacora.dto.js';

export interface NuevaEntrada {
  usuarioId: string;
  empresaId: string | null;
  accion: string;
  detalle?: Record<string, unknown>;
  direccionIp: string | null;
}

/** Las entradas con esas acciones o, con `excluir`, todas las demás. */
export interface FiltroDeAcciones {
  acciones: readonly string[];
  excluir?: boolean;
  /** Suma los resultados con ese código HTTP: lo que se negó después de anotar el intento. */
  resultadosConEstado?: number;
}

/** Registro de lo que hace soporte (superacceso) en cuentas ajenas; nunca se modifica. */
export interface Bitacora {
  /** @returns el id de la entrada. */
  registrar(entrada: NuevaEntrada): Promise<string>;
  /** Las más nuevas primero. */
  recientes(limite: number, filtro?: FiltroDeAcciones): Promise<EntradaDeBitacoraDto[]>;
}
