import type { EntradaDeBitacoraDto } from '../dto/entrada-de-bitacora.dto.js';

export interface NuevaEntrada {
  usuarioId: string;
  empresaId: string | null;
  accion: string;
  detalle?: Record<string, unknown>;
  direccionIp: string | null;
}

/** Registro de lo que hace soporte (superacceso) en cuentas ajenas; nunca se modifica. */
export interface Bitacora {
  /** @returns el id de la entrada. */
  registrar(entrada: NuevaEntrada): Promise<string>;
  /** Las más nuevas primero; con `acciones`, solo esas. */
  recientes(limite: number, acciones?: readonly string[]): Promise<EntradaDeBitacoraDto[]>;
}
