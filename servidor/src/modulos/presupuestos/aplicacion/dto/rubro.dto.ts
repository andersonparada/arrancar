import type { MedidaDeRubro, SentidoDeRubro } from '../../dominio/rubro.js';

/** Rubro tal como lo ve el usuario en pantalla. */
export interface RubroDto {
  id: string;
  nombre: string;
  grupo: string | null;
  orden: number;
  mide: MedidaDeRubro;
  mueveDinero: boolean;
  pagaIva: boolean;
  activo: boolean;
  sentido: SentidoDeRubro | null;
  esDePlanilla: boolean;
}

/** Lo que se recibe para registrar o cambiar un rubro, ya validado en su forma. */
export type SolicitudDeRubro = Omit<RubroDto, 'id' | 'sentido' | 'esDePlanilla'> & {
  sentido?: SentidoDeRubro | null | undefined;
  esDePlanilla?: boolean | undefined;
};

/** Al cambiarlo se puede decir por qué; se exige si el cambio toca lo que ya se aprobó. */
export type SolicitudDeCambioDeRubro = SolicitudDeRubro & { motivo?: string | null };
