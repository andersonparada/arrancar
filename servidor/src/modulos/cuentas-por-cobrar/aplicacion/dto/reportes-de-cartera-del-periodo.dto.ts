import type { armarCastigos } from '../../dominio/reportes-de-cartera/castigos.js';
import type { armarCobrosRealizados } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';
import { enQuetzales, type EnQuetzales } from './en-quetzales.js';

type CobrosArmados = ReturnType<typeof armarCobrosRealizados> & Rango;
type CastigosArmados = ReturnType<typeof armarCastigos> & Rango;

export type CobrosRealizadosDto = EnQuetzales<CobrosArmados>;
export type CastigosDto = EnQuetzales<CastigosArmados>;

export const cobrosRealizadosDto = (reporte: CobrosArmados): CobrosRealizadosDto => enQuetzales(reporte);
export const castigosDto = (reporte: CastigosArmados): CastigosDto => enQuetzales(reporte);
