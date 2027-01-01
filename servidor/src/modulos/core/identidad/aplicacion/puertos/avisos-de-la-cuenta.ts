import type { AvisoDeLaCuentaDto, PersonasDeLaCuentaDto } from '../dto/aviso.dto.js';

export interface NuevoAviso {
  suceso: 'fin_del_alta' | 'recuperacion';
  sobreUsuarioId: string;
  motivo: string | null;
}

/** Los avisos dentro de la aplicación, en la cuenta de la unidad de trabajo en curso. */
export interface AvisosDeLaCuenta {
  /** Un aviso por destinatario, con la fecha de la recuperación anterior de la cuenta. */
  registrar(cuentaId: string, aviso: NuevoAviso, destinatarios: readonly string[]): Promise<void>;
  conAccesoTotal(cuentaId: string): Promise<string[]>;
  /** Alguien más entra en alguna empresa de la cuenta. */
  hayOtrosUsuarios(cuentaId: string, usuarioId: string): Promise<boolean>;
  /** Los no marcados y, marcados o no, los que todavía están en su plazo. */
  pendientesDe(cuentaId: string, usuarioId: string): Promise<AvisoDeLaCuentaDto[]>;
  /** @returns `false` si no es suyo o no existe. */
  entender(avisoId: string, usuarioId: string): Promise<boolean>;
}

/** A quién se le abrió la cuenta, quiénes tienen acceso total y quiénes son dueños de cada empresa. */
export interface PersonasDeLaCuenta {
  de(operador: { cuentaId: string; empresaId: string; usuarioId: string }): Promise<PersonasDeLaCuentaDto>;
}
