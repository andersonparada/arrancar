import type { armarAntiguedad } from '../../dominio/reportes-de-cartera/antiguedad.js';
import type { ClienteDeCartera, Excluido, FiltroDeClase } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import type { armarEstadoDeCuenta } from '../../dominio/reportes-de-cartera/estado-de-cuenta.js';
import type {
  armarPorVencer,
  armarSaldosAFavor,
  armarSaldosPorCliente,
} from '../../dominio/reportes-de-cartera/saldos.js';
import { enQuetzales, type EnQuetzales } from './en-quetzales.js';

type Corte = { corte: string; excluido: Excluido };

type AntiguedadArmada = ReturnType<typeof armarAntiguedad> & Corte & { avisoDePrescripcion: string };
type SaldosArmados = ReturnType<typeof armarSaldosPorCliente> & Corte;
type PorVencerArmado = ReturnType<typeof armarPorVencer> & Corte;
type AFavorArmados = ReturnType<typeof armarSaldosAFavor> & Corte;
type EstadoArmado = ReturnType<typeof armarEstadoDeCuenta> & {
  cliente: ClienteDeCartera;
  desde: string;
  hasta: string;
  clase: FiltroDeClase;
};

export type AntiguedadDto = EnQuetzales<AntiguedadArmada>;
export type SaldosPorClienteDto = EnQuetzales<SaldosArmados>;
export type PorVencerDto = EnQuetzales<PorVencerArmado>;
export type SaldosAFavorDto = EnQuetzales<AFavorArmados>;
export type EstadoDeCuentaDto = EnQuetzales<EstadoArmado>;

export const antiguedadDto = (reporte: AntiguedadArmada): AntiguedadDto => enQuetzales(reporte);
export const saldosPorClienteDto = (reporte: SaldosArmados): SaldosPorClienteDto => enQuetzales(reporte);
export const porVencerDto = (reporte: PorVencerArmado): PorVencerDto => enQuetzales(reporte);
export const saldosAFavorDto = (reporte: AFavorArmados): SaldosAFavorDto => enQuetzales(reporte);
export const estadoDeCuentaDto = (reporte: EstadoArmado): EstadoDeCuentaDto => enQuetzales(reporte);
