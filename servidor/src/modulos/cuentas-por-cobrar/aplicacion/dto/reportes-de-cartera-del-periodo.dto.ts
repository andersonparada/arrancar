import type { armarCastigos } from '../../dominio/reportes-de-cartera/castigos.js';
import type { armarCobrosRealizados } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import type { FiltroDeClase } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';
import type { Encabezado } from './reportes-de-cartera.dto.js';
import { enQuetzales, type EnQuetzales } from './en-quetzales.js';

type CobrosArmados = ReturnType<typeof armarCobrosRealizados> & Rango & Encabezado & { clase: FiltroDeClase };
type CastigosArmados = ReturnType<typeof armarCastigos> & Rango & Encabezado;

export type CobrosRealizadosDto = EnQuetzales<CobrosArmados>;
export type CastigosDto = EnQuetzales<CastigosArmados>;

export const cobrosRealizadosDto = (reporte: CobrosArmados): CobrosRealizadosDto => enQuetzales(reporte);
export const castigosDto = (reporte: CastigosArmados): CastigosDto => enQuetzales(reporte);
