import type { EmpresaParaImprimir } from './impresion.dto.js';
import type { EstadoDePlanilla } from '../../dominio/datos-de-planilla.js';
import type { PagoDeVacaciones } from '../../dominio/datos-de-novedad.js';

/**
 * Lo que la constancia dice de un goce y puede cambiar con el tiempo (el calendario, otro goce, el puesto): se guarda al
 * registrarlo para que la reimpresión diga lo mismo que el papel firmado. Sin dinero.
 */
export interface HojaDelGoce {
  puesto: string;
  regreso: string;
  saldo: string | null;
}

/** Un goce vigente como lo necesita su constancia. */
export interface GoceParaConstancia {
  novedadId: string;
  trabajadorId: string;
  nombre: string;
  codigo: string;
  primerDia: string;
  diasCalendario: number;
  diasHabiles: string;
  pago: PagoDeVacaciones;
  /** `null` en los goces registrados antes de guardarla: se calcula al imprimir. */
  hoja: HojaDelGoce | null;
}

/** El recibo de vacaciones que paga un goce, en una planilla que no está anulada. */
export interface ReciboDelGoce {
  novedadId: string;
  reciboId: string;
  planilla: {
    id: string;
    numero: number;
    anio: number;
    estado: EstadoDePlanilla;
    fechaDePago: string;
    /** El día en que de verdad se le pagó; `null` mientras no haya un pago vigente. */
    pagadoEl: string | null;
  };
}

/** Lo que dice una constancia de vacaciones: nada de dinero. */
export interface ConstanciaDeVacaciones {
  trabajador: { nombre: string; codigo: string; puesto: string };
  primerDia: string;
  ultimoDia: string;
  regreso: string;
  diasCalendario: number;
  diasHabiles: string;
  /** Días hábiles de años cumplidos que quedan después de este goce; `null` si no se puede saber. */
  saldo: string | null;
  pago: PagoDeVacaciones;
  planilla: ReciboDelGoce['planilla'] | null;
  /** `aaaa-mm-dd` de la primera emisión si es una copia. */
  reimpresionDe: string | null;
  /** La versión del texto con que se emitió. */
  version: number;
}

export interface DatosDelPdfDeVacaciones {
  empresa: EmpresaParaImprimir;
  copias: 1 | 2;
  constancias: ConstanciaDeVacaciones[];
}
