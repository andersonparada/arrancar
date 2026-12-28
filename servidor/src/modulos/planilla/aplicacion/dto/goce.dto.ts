import type { PagoDeVacaciones } from '../../dominio/datos-de-novedad.js';
import type { AvisoDelGoce } from '../../dominio/vacaciones/avisos-del-goce.js';
import type { DiaDelGoce } from '../../dominio/vacaciones/dias-del-goce.js';

/** Lo que se escribe de un goce de vacaciones. */
export interface SolicitudDeGoce {
  trabajadorId: string;
  primerDia: string;
  /** Días hábiles, en texto (admite medios días). */
  diasHabiles: string;
  pago: PagoDeVacaciones;
  observaciones: string | null;
  /** Con semana de seis días: la persona no trabaja los sábados (lleva motivo en observaciones). */
  sabadoNoSeTrabaja: boolean;
}

/** Lo que corresponde pagar por el goce; solo para quien ve montos. */
export interface PagoDelGoceDto {
  ventanaDesde: string;
  ventanaHasta: string;
  metodo: 'salario_vigente' | 'promedio';
  tramos: { desde: string; hasta: string; dias: number; salarioDiario: string; subidoAlMinimo: boolean }[];
  total: string;
  salarioVigente: string | null;
}

export interface GoceCalculadoDto {
  primerDia: string;
  ultimoDia: string;
  regreso: string;
  diasCalendario: number;
  diasHabiles: string;
  dias: DiaDelGoce[];
  /** Días hábiles de años cumplidos sin gozar; `null` si no se puede saber. */
  saldo: string | null;
  /** 1 si es el primer goce del año de servicio. */
  parte: number;
  cruces: { fecha: string; tipo: string }[];
  avisos: AvisoDelGoce[];
  pago: PagoDelGoceDto | null;
}

export interface GoceRegistradoDto extends GoceCalculadoDto {
  novedadId: string;
}
