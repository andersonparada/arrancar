import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { VerificadorDeCredencial } from '../../../../core/identidad/aplicacion/puertos/verificador-de-credencial.js';
import type { AutorizacionesDeCaja, ConsultasDeAutorizantes } from '../../puertos/puertos-de-autorizaciones.js';
import type { ConsultasDeAccesosACajas, ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';

/** Lo que usa el caso de uso de pedir la autorización de una segunda persona. */
export interface DependenciasDeAutorizaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  verificador: VerificadorDeCredencial;
  cajas: ConsultasDeCajas;
  accesos: ConsultasDeAccesosACajas;
  autorizantes: ConsultasDeAutorizantes;
  autorizaciones: AutorizacionesDeCaja;
  permisosDeUsuario: PermisosDeUsuario;
}

/** El recurso con que se audita cada autorización, concedida o rechazada. */
export const RECURSO_DE_AUTORIZACIONES = 'cuentas-por-cobrar.autorizaciones';
