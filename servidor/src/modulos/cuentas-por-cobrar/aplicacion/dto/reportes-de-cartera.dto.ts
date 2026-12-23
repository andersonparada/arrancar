import type { armarAntiguedad } from '../../dominio/reportes-de-cartera/antiguedad.js';
import type { armarAnticiposSinFactura } from '../../dominio/reportes-de-cartera/anticipos-sin-factura.js';
import type { ClienteDeCartera, Excluido, FiltroDeClase } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import type { armarEstadoDeCuenta } from '../../dominio/reportes-de-cartera/estado-de-cuenta.js';
import type { armarSaldosAFavor } from '../../dominio/reportes-de-cartera/saldos-a-favor.js';
import type { armarPorVencer, armarSaldosPorCliente } from '../../dominio/reportes-de-cartera/saldos.js';
import { enQuetzales, type EnQuetzales } from './en-quetzales.js';

/** La línea de filtros y las notas que acompañan al reporte en pantalla, en papel y en Excel. */
export type Encabezado = { filtros: string; notas: string[] };

type Corte = Encabezado & { corte: string; excluido: Excluido | null };

type AntiguedadArmada = ReturnType<typeof armarAntiguedad> & Corte & { avisoDePrescripcion: string };
type SaldosArmados = ReturnType<typeof armarSaldosPorCliente> & Corte;
type PorVencerArmado = ReturnType<typeof armarPorVencer> &
  Encabezado & { corte: string; excluido: Pick<Excluido, 'porCobrarCentavos'> | null };
type AFavorArmados = ReturnType<typeof armarSaldosAFavor> &
  Encabezado & { corte: string; excluido: Pick<Excluido, 'aFavorCentavos'> | null };
type EstadoArmado = ReturnType<typeof armarEstadoDeCuenta> &
  Encabezado & {
    cliente: ClienteDeCartera;
    desde: string;
    hasta: string;
    clase: FiltroDeClase;
  };

type AnticiposArmados = ReturnType<typeof armarAnticiposSinFactura> & Encabezado;

export type AntiguedadDto = EnQuetzales<AntiguedadArmada>;
export type SaldosPorClienteDto = EnQuetzales<SaldosArmados>;
export type PorVencerDto = EnQuetzales<PorVencerArmado>;
export type SaldosAFavorDto = EnQuetzales<AFavorArmados>;
export type EstadoDeCuentaDto = EnQuetzales<EstadoArmado>;
export type AnticiposSinFacturaDto = EnQuetzales<AnticiposArmados>;

export const antiguedadDto = (reporte: AntiguedadArmada): AntiguedadDto => enQuetzales(reporte);
export const saldosPorClienteDto = (reporte: SaldosArmados): SaldosPorClienteDto => enQuetzales(reporte);
export const porVencerDto = (reporte: PorVencerArmado): PorVencerDto => enQuetzales(reporte);
export const saldosAFavorDto = (reporte: AFavorArmados): SaldosAFavorDto => enQuetzales(reporte);
export const estadoDeCuentaDto = (reporte: EstadoArmado): EstadoDeCuentaDto => enQuetzales(reporte);
export const anticiposSinFacturaDto = (reporte: AnticiposArmados): AnticiposSinFacturaDto => enQuetzales(reporte);
