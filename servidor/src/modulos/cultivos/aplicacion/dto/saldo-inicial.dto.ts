import type { AvisoDeSaldoInicial } from '../../dominio/avisos-de-saldo-inicial.js';

/** Un renglón del saldo inicial como se escribe: el rubro y su costo acumulado al corte (dinero como texto). */
export interface SolicitudDeRenglonDeSaldoInicial {
  rubroId: string;
  monto: string;
}

/** Lo que se recibe para cargar el costo acumulado de un ciclo al corte (carga inicial). */
export interface SolicitudDeSaldoInicial {
  fechaDeCorte: string;
  renglones: SolicitudDeRenglonDeSaldoInicial[];
}

/** El saldo inicial tal como quedó cargado. */
export interface SaldoInicialCargadoDto {
  cicloId: string;
  fechaDeCorte: string;
  renglones: SolicitudDeRenglonDeSaldoInicial[];
  total: string;
}

/** Una compra anterior al inicio de la empresa ya cargada aparte del saldo, al ciclo o a la bolsa común de su localidad. */
export interface CompraAnteriorDto {
  asignacionId: string;
  anio: number;
  numero: number;
  destino: 'ciclo' | 'bolsa';
  /** La fecha de la compra. */
  fechaDelOrigen: string;
  /** La fecha con que entró su costo. */
  fecha: string;
  rubroId: string;
  rubroNombre: string;
  monto: string;
}

/** Lo que se suma a la respuesta de cargar o corregir para que no se cuente dos veces el mismo costo. */
export interface AvisosDelSaldoInicialDto {
  avisos: AvisoDeSaldoInicial[];
  comprasAnteriores: CompraAnteriorDto[];
}

/** El saldo inicial recién cargado, con sus avisos. */
export type SaldoInicialConAvisosDto = SaldoInicialCargadoDto & AvisosDelSaldoInicialDto;

/** Cuántas compras anteriores hay en un destino y cuánto suman. */
export interface ResumenDeComprasAnterioresDto {
  cantidad: number;
  total: string;
}

/** Lo que la pantalla necesita saber del saldo inicial de un ciclo antes de escribir el monto. */
export interface SaldoInicialDelCicloDto {
  cicloId: string;
  fechaDeInicio: string | null;
  /** El día anterior al inicio de la empresa. */
  corteEsperado: string | null;
  saldo: {
    fechaDeCorte: string;
    total: string;
    renglones: { rubroId: string; rubroNombre: string; monto: string }[];
  } | null;
  /** Con la carga cerrada va vacía: queda solo `resumenDeCompras` (P-7). */
  comprasAnteriores: CompraAnteriorDto[];
  resumenDeCompras: { ciclo: ResumenDeComprasAnterioresDto; bolsa: ResumenDeComprasAnterioresDto };
  /** El mismo error que daría la acción, sin lanzarlo. */
  impedimento: { codigo: string; mensaje: string } | null;
}

/** Lo que se pide para corregir el saldo inicial de un ciclo: el saldo nuevo completo y el porqué. */
export interface SolicitudDeCorreccionDeSaldoInicial extends SolicitudDeSaldoInicial {
  motivo: string;
}

/** El saldo inicial de un ciclo antes y después de corregirlo. */
export interface SaldoInicialCorregidoDto extends AvisosDelSaldoInicialDto {
  anterior: SaldoInicialCargadoDto;
  nuevo: SaldoInicialCargadoDto;
}

/** Lo que se pide para quitar el saldo inicial de un ciclo o desligar el activo de una plantación: el porqué. */
export interface SolicitudDeMotivo {
  motivo: string;
}
