import type { ConstanciaDeApertura, DatosDeInicio } from '../../dominio/inicio.js';

/** El inicio de la contabilidad tal como lo ve el usuario. */
export type InicioDto = DatosDeInicio & ConstanciaDeApertura;

/** Lo que se recibe para iniciar la contabilidad o cambiar sus datos. */
export type SolicitudDeInicio = DatosDeInicio & {
  /** Solo al armar otra vez con anulaciones resueltas a mano (CT-ORI-h). */
  motivo?: string | null;
};
