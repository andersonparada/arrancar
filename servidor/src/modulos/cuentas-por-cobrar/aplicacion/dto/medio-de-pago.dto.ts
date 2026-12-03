import type { ClaveDeMedioDeSistema } from '../../dominio/medio-de-pago.js';

/** Medio de pago tal como lo ve el usuario en pantalla. */
export interface MedioDePagoDto {
  id: string;
  nombre: string;
  /** Solo los cuatro medios de sistema la llevan; el resto, `null`. */
  claveDeSistema: ClaveDeMedioDeSistema | null;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un medio de pago, ya validado en su forma. */
export type SolicitudDeMedioDePago = Omit<MedioDePagoDto, 'id' | 'claveDeSistema'>;
