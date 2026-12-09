import type { Especie } from '../../dominio/especies.js';

/** Raza tal como lo ve el usuario en pantalla. */
export interface RazaDto {
  id: string;
  nombre: string;
  especie: Especie;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar una raza, ya validado en su forma. */
export type SolicitudDeRaza = Omit<RazaDto, 'id'>;
