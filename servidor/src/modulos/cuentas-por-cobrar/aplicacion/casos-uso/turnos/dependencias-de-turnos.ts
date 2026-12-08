import { createHash } from 'node:crypto';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { FuncionesDeEmpresa } from '../../puertos/puertos-de-movimientos.js';
import type { ConsultasDeAccesosACajas, RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { AutorizacionesDeTurno, ConsultasDeTurnos, RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';

/** La clave del correlativo de los turnos (`core.correlativos`). */
export const CORRELATIVO_DE_TURNOS = 'cuentas-por-cobrar.turnos';

/** Lo que usan los casos de uso de los turnos. */
export interface DependenciasDeTurnos {
  unidadDeTrabajo: UnidadDeTrabajo;
  cajas: RepositorioDeCajas;
  turnos: RepositorioDeTurnos;
  consultas: ConsultasDeTurnos;
  accesos: ConsultasDeAccesosACajas;
  autorizaciones: AutorizacionesDeTurno;
  permisosDeUsuario: PermisosDeUsuario;
  funciones: Pick<FuncionesDeEmpresa, 'cajaEncendida'>;
  reloj: Reloj;
  correlativos: Correlativos;
}

/** La operación que acepta el responsable: abrir el turno de esa caja a su nombre con ese fondo. */
export interface OperacionDeAceptacion {
  cajaId: string;
  responsableId: string;
  fondoInicial: string;
}

/**
 * El hash (sha-256) que liga la aceptación (`autorizaciones_de_caja.hash_de_operacion`, acción `aceptar_turno`) a la
 * operación: quien acepta lo hace para esa caja, ese responsable y ese fondo, y no para otra cosa.
 */
export function hashDeAceptacionDeTurno({ cajaId, responsableId, fondoInicial }: OperacionDeAceptacion): string {
  const operacion = ['aceptar_turno', cajaId, responsableId, aCentavos(fondoInicial)].join('|');
  return createHash('sha256').update(operacion).digest('hex');
}
