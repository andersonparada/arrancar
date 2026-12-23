import type { CredencialDeSegundaPersona } from '../puertos/puertos-de-autorizacion.js';

/** Las funciones que la empresa tiene encendidas. */
export interface FuncionesDto {
  caja: boolean;
  credito: boolean;
  cartera: boolean;
  controlDeExistencias: boolean;
  /** Solo en la respuesta al cambiarlas. */
  avisos?: string[];
}

/** El conteo valuado de la mercadería, que se pide al apagar el control de existencias si la hay. */
export interface ConteoSolicitado {
  /** Quetzales con hasta dos decimales, como texto: nunca un número de punto flotante. */
  valor: string;
}

export interface SolicitudDeCambioDeFunciones extends FuncionesDto {
  motivo: string;
  conteo?: ConteoSolicitado | undefined;
  /** Otra persona con el permiso, si hay otra: se identifica en el momento y no abre sesión (§4.8). */
  segundaPersona?: CredencialDeSegundaPersona | undefined;
}
