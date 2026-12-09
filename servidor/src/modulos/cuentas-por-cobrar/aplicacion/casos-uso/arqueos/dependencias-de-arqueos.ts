import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { PERMISO_DE_VER_ESPERADO } from '../../../dominio/reglas-de-arqueos.js';
import type { Turno } from '../../../dominio/turno.js';
import { esperadoDelTurno, type EsperadoDelTurno, type PartidaDelTurno } from '../../../dominio/esperado-del-turno.js';
import type { AutorizacionesDeCaja } from '../../puertos/puertos-de-autorizaciones.js';
import type { ConsultasDeArqueos, ControlesDeCaja, RepositorioDeArqueos } from '../../puertos/puertos-de-arqueos.js';
import type { ConsultasDeAccesosACajas } from '../../puertos/puertos-de-cajas.js';
import type { PartidasDelTurno } from '../../puertos/puertos-de-movimientos.js';
import type { ConsultasDeTurnos, RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';

/** El recurso con que se auditan las anulaciones de arqueos. */
export const RECURSO_DE_ARQUEOS = 'cuentas-por-cobrar.arqueos';

/** El recurso con que se auditan el cierre y la reapertura de los turnos. */
export const RECURSO_DE_TURNOS = 'cuentas-por-cobrar.turnos';

/** Lo que usan los casos de uso de arqueos, cierre y reapertura. */
export interface DependenciasDeArqueos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  permisosDeUsuario: PermisosDeUsuario;
  turnos: RepositorioDeTurnos;
  consultasDeTurnos: ConsultasDeTurnos;
  arqueos: RepositorioDeArqueos;
  consultas: ConsultasDeArqueos;
  partidas: PartidasDelTurno;
  controles: ControlesDeCaja;
  accesos: ConsultasDeAccesosACajas;
  autorizaciones: AutorizacionesDeCaja;
}

/** Si el operador puede ver lo esperado de un arqueo ciego (`arqueos.ver-esperado`). */
export function puedeVerLoEsperado(dependencias: DependenciasDeArqueos, operador: Operador): Promise<boolean> {
  return operadorTienePermiso(dependencias.permisosDeUsuario, operador, PERMISO_DE_VER_ESPERADO);
}

/** Lo que se espera del turno ahora mismo, con las partidas de donde sale. */
export async function esperadoActual(
  dependencias: Pick<DependenciasDeArqueos, 'partidas'>,
  turno: Turno,
): Promise<{ esperado: EsperadoDelTurno; partidas: PartidaDelTurno[] }> {
  const propias = turno.instantanea();
  const partidas = await dependencias.partidas.de(propias.id.valor);
  return { esperado: esperadoDelTurno(propias.fondoInicialEnCentavos, partidas), partidas };
}
