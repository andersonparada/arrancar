import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Establecimiento } from '../../../dominio/establecimiento.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasEstablecimientos } from '../../puertos/consultas-establecimientos.js';
import type { LocalidadesVisibles, TercerosDeLaCuenta } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioEstablecimientos } from '../../puertos/repositorio-establecimientos.js';

/** Lo que usan los casos de uso de los establecimientos. */
export interface DependenciasDeEstablecimientos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioEstablecimientos;
  consultas: ConsultasEstablecimientos;
  auditoria: Auditoria;
  reloj: Reloj;
  configuracion: ConfiguracionDeGanaderia;
  localidades: LocalidadesVisibles;
  terceros: TercerosDeLaCuenta;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function establecimientoExistente(
  repositorio: RepositorioEstablecimientos,
  id: string,
): Promise<Establecimiento> {
  const establecimiento = await repositorio.buscar(Identificador.desde(id));
  if (!establecimiento) throw new RecursoNoEncontrado('El establecimiento');
  return establecimiento;
}
