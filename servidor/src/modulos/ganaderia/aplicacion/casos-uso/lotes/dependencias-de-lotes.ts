import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { RepositorioRegistrosDiarios } from '../../puertos/repositorio-registros-diarios.js';
import type { TercerosDeLaCuenta } from '../../puertos/referencias-de-establecimientos.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Lote } from '../../../dominio/lote.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasLotes } from '../../puertos/consultas-lotes.js';
import type { PertenenciasALotes } from '../../puertos/pertenencias-a-lotes.js';
import type { LocalidadesVisibles } from '../../puertos/referencias-de-establecimientos.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { PesosRecientes } from '../../puertos/pesos-recientes.js';
import type { RepositorioInstalaciones } from '../../puertos/repositorio-instalaciones.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';

/** Lo que usan los casos de uso de los lotes. */
export interface DependenciasDeLotes {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioLotes;
  consultas: ConsultasLotes;
  pertenencias: PertenenciasALotes;
  /** El libro de cabezas de los lotes que se llevan por cabezas. */
  movimientos: RepositorioMovimientosDeLote;
  /** Los registros diarios también son historia del lote. */
  registros: Pick<RepositorioRegistrosDiarios, 'delLote'>;
  /** El dueño de las cabezas de un lote de terceros o en sociedad. */
  terceros: TercerosDeLaCuenta;
  auditoria: Auditoria;
  reloj: Reloj;
  configuracion: ConfiguracionDeGanaderia;
  localidades: LocalidadesVisibles;
  instalaciones: Pick<RepositorioInstalaciones, 'buscar'>;
  /** Los últimos pesajes de cada lote, para su avance en la lista. */
  pesos: PesosRecientes;
  /** Los pesos de la lista exigen `ganaderia.pesajes.ver`. */
  permisos: PermisosDelOperador;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function loteExistente(repositorio: RepositorioLotes, id: string): Promise<Lote> {
  const lote = await repositorio.buscar(Identificador.desde(id));
  if (!lote) throw new RecursoNoEncontrado('El lote');
  return lote;
}
