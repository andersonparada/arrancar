import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CertificadorFel } from './certificador-fel.js';

export interface CertificadoresDisponibles {
  /** Los programados que la instalación tiene habilitados. */
  habilitados(operador: Operador): Promise<CertificadorFel[]>;
  /** El de esa clave, aunque ya no esté habilitado (para lo que ya se conectó). */
  de(clave: string): CertificadorFel | null;
  segundosDeEspera(operador: Operador): Promise<number>;
}

export interface ConfirmacionDeContrasena {
  /** @throws si la contraseña no es la del operador o ya probó demasiadas veces. */
  confirmar(operador: Operador, contrasena: string): Promise<void>;
}

export interface NitDeLaEmpresa {
  /** El de la empresa de la transacción. */
  obtener(): Promise<string | null>;
}

export interface AvisoDeCredencial {
  /** Avisa a quienes tienen acceso total en la cuenta, dentro de la unidad de trabajo del cambio. */
  avisar(operador: Operador, conexion: { id: string; nombre: string }): Promise<void>;
}
