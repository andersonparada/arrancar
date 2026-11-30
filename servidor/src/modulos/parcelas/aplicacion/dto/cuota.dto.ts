import type { ClaseDeContrato, FormaDeRenta, LadoDeContrato } from '../../dominio/datos-de-contrato.js';
import type { EstadoDeCuota } from '../../dominio/cuota-de-renta.js';

/** Una cuota del calendario de rentas tal como la ve el usuario. El dinero viaja como texto. */
export interface CuotaDeRentaDto {
  id: string;
  contratoId: string;
  numero: number;
  vencimiento: string;
  periodoDesde: string;
  periodoHasta: string;
  /** Lo pactado cuando se generó la cuota. */
  formaDeRenta: FormaDeRenta;
  porcentajeDeCosecha: string | null;
  monto: string | null;
  /** Lo pactado cuando se generó la cuota, no lo que diga hoy el contrato. */
  moneda: string | null;
  producto: string | null;
  unidadDeEspecie: string | null;
  cantidad: string | null;
  estado: EstadoDeCuota;
  referencia: string | null;
  marcadaEn: string | null;
  motivoDeOmision: string | null;
}

/** Una cuota de la lista de rentas, con lo del contrato que hace falta para reconocerla. */
export interface CuotaDeLaListaDto extends CuotaDeRentaDto {
  contratoNumero: number;
  contratoAnio: number;
  contraparte: string;
  lado: LadoDeContrato;
  clase: ClaseDeContrato;
  localidadId: string;
  localidadNombre: string;
}

/** Los filtros de la lista de rentas. */
export interface FiltrosDeCuotas {
  contratoId?: string;
  localidadId?: string;
  lado?: LadoDeContrato;
  estado?: EstadoDeCuota;
  /** Las que vencen a más tardar ese día (con `estado: pendiente`, las vencidas o por vencer). */
  venceAntesDe?: string;
  /** Deja fuera las cuotas de contratos anulados (que se omiten sin que haya renta que cobrar o pagar). */
  sinContratosAnulados?: boolean;
}

export interface SolicitudDeMarcaDeCuota {
  referencia: string | null;
}

export interface SolicitudDeOmisionDeCuota {
  motivo: string;
}
