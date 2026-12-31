import type { PorConfirmar } from '../../dominio/solicitud/aceptacion.js';

export interface SolicitudPorMarcar extends PorConfirmar {
  conexionId: string;
  recursoDueno: string;
  documentoDuenoId: string;
}

export interface PendientesDeLaSat {
  sinConfirmar: number;
  /** Solo facturas. */
  rechazadas: number;
  notasEnTramite: number;
  notasSinDecidir: number;
}

export interface RepositorioDeAceptacion {
  /** Las facturas y notas certificadas, ya registradas por su dueño y sin anular, que la SAT no ha confirmado. */
  porConfirmar(): Promise<SolicitudPorMarcar[]>;
  /** La misma, de una sola y `for update`; `null` si no está por confirmar. */
  tomar(solicitudId: string): Promise<SolicitudPorMarcar | null>;
  marcar(solicitudId: string, datos: { aceptacion: 'aceptada' | 'rechazada'; motivo: string | null }): Promise<void>;
  /** Del mes (`AAAA-MM`): sin confirmar, rechazadas sin otra certificada en su lugar y notas que no terminan. */
  pendientesDelMes(mes: string): Promise<PendientesDeLaSat>;
}
