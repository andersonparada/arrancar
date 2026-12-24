import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { RetencionesDeUnaPersona } from '../../dominio/embargos/retencion.js';

/** Lo que de una línea retenida se muestra y no cambia cuánto se puede pagar. */
export interface PresentacionDeLaLinea {
  trabajadorNombre: string | null;
  beneficiarioId: string | null;
  beneficiarioNombre: string | null;
  /** La referencia reservada `EMB-…` de un embargo. */
  referencia: string | null;
  localidadId: string;
  grupoDePagoId: string;
  /** El trabajador ya cobró el recibo del que salió. */
  cobrado: boolean;
  /** En ese recibo una pensión de alimentos no cupo entera. */
  alimentosSinCaber: boolean;
}

export interface RetencionesLeidas {
  personas: RetencionesDeUnaPersona[];
  lineas: ReadonlyMap<string, PresentacionDeLaLinea>;
  /** Cuántas líneas hay de verdad detrás de cada beneficiario, se vean o no. */
  lineasPorBeneficiario: ReadonlyMap<string, number>;
}

/** Lee, en la transacción en curso, lo retenido para terceros con lo que decide cuánto se puede pagar. */
export interface LectorDeRetenciones {
  /**
   * @param conEmbargos Si no, las líneas de embargos no se entregan (ni sus órdenes se leen).
   * @throws PlanillaFueraDeAlcance si no se ven todas las órdenes de una persona.
   */
  leer(filtro: { conEmbargos: boolean }): Promise<RetencionesLeidas>;
}

export interface PoliticasDeRetenciones {
  /** `planilla.embargos.separacion_al_pagar = 'avisar'`. */
  permiteExcepcion(operador: Operador): Promise<boolean>;
  /** `planilla.embargos.freno_por_alimentos_posteriores = 'siempre'`. */
  frenaSiempreLosAlimentos(operador: Operador): Promise<boolean>;
}

/** Si la empresa exige aprobar en Bancos las notas de débito: entonces no hay excepción a la separación. */
export interface AprobacionesDeNotas {
  encendidas(operador: Operador): Promise<boolean>;
}
