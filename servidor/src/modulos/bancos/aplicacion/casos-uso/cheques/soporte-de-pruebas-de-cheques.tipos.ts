import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { AuditoriaEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { ReglasDeAprobacion } from '../../../dominio/aprobaciones/evaluador-de-aprobacion.js';
import type { ChequerasEnMemoria } from '../../../pruebas/dobles-de-chequeras.js';
import type { ChequesEnMemoria } from '../../../pruebas/dobles-de-cheques.js';
import type { MovimientosEnMemoria } from '../../../pruebas/dobles-de-movimientos.js';
import type { PuertaDeAprobacion } from '../../puerta-de-aprobacion.js';
import type { ReglasDeLaCuenta } from '../../reglas-de-la-cuenta.js';

/** Lo que cambia de una prueba de cheques a otra. */
export interface OpcionesDelEntorno {
  permiteSobregiro: boolean;
  reloj: Reloj;
  /** Si el módulo Cuentas por pagar está activo en la cuenta de la prueba (P3). */
  cuentasPorPagarActivo: boolean;
  /** Las variables `bancos.aprobaciones.*` de la prueba; por omisión ningún tipo pide aprobación. */
  reglasDeAprobacion: Partial<ReglasDeAprobacion>;
}

export interface Dobles {
  movimientos: MovimientosEnMemoria;
  cheques: ChequesEnMemoria;
  chequeras: ChequerasEnMemoria;
  auditoria: AuditoriaEnMemoria;
}

/** Lo que cambia según la prueba y arma las dependencias de los cheques. */
export interface EntornoDeCheques {
  unidadDeTrabajo: UnidadDeTrabajo;
  reglas: ReglasDeLaCuenta;
  reloj: Reloj;
  cuentasPorPagarActivo: boolean;
  aprobaciones: PuertaDeAprobacion;
}
