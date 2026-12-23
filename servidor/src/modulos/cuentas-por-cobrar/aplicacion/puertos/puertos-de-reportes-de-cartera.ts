import type { CarteraAlCorte } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import type { CastigoDelPeriodo } from '../../dominio/reportes-de-cartera/castigos.js';
import type { CobroDelPeriodo } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import type { HechoDelCliente } from '../../dominio/reportes-de-cartera/estado-de-cuenta.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';

export interface FiltroDeCobrosRealizados extends Rango {
  clienteId?: string | undefined;
  forma?: string | undefined;
  medio?: string | undefined;
  cuentaBancariaId?: string | undefined;
}

/** Las lecturas de los reportes de cartera; todas a una fecha y limitadas por la seguridad por empresa (RLS). */
export interface ConsultasDeReportesDeCartera {
  /** Los documentos y recibos con saldo al corte, de un cliente o de todos. */
  carteraAl(corte: string, clienteId?: string): Promise<CarteraAlCorte>;
  /** Todo lo que movió la deuda del cliente hasta la fecha, con sus anulaciones. */
  hechosDelCliente(clienteId: string, hasta: string): Promise<HechoDelCliente[]>;
  cobrosDelPeriodo(filtro: FiltroDeCobrosRealizados): Promise<CobroDelPeriodo[]>;
  castigosDelPeriodo(rango: Rango & { clienteId?: string | undefined }): Promise<CastigoDelPeriodo[]>;
  cliente(clienteId: string): Promise<{ clienteNombre: string; nit: string | null } | null>;
}

/** Lo que la empresa configura de sus reportes. */
export interface ConfiguracionDeReportesDeCartera {
  tramosDeAntiguedad(empresa: { cuentaId: string; empresaId: string }): Promise<number[]>;
  aniosDeAvisoDePrescripcion(empresa: { cuentaId: string; empresaId: string }): Promise<number>;
}
