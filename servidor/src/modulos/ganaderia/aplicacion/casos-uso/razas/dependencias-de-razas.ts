import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Raza } from '../../../dominio/raza.js';
import type { ConsultasRazas } from '../../puertos/consultas-razas.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { RepositorioRazas } from '../../puertos/repositorio-razas.js';

/** Lo que usan los casos de uso de las razas. */
export interface DependenciasDeRazas {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioRazas;
  consultas: ConsultasRazas;
  auditoria: Auditoria;
  configuracion: ConfiguracionDeGanaderia;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function razaExistente(repositorio: RepositorioRazas, id: string): Promise<Raza> {
  const raza = await repositorio.buscar(Identificador.desde(id));
  if (!raza) throw new RecursoNoEncontrado('La raza');
  return raza;
}
