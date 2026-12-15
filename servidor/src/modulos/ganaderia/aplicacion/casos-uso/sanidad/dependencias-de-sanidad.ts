import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AplicacionSanitaria } from '../../../dominio/aplicacion-sanitaria.js';
import type { ConsultasAplicaciones } from '../../puertos/consultas-aplicaciones.js';
import type { InventarioDeGanaderia } from '../../puertos/inventario-de-ganaderia.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioAplicaciones } from '../../puertos/repositorio-aplicaciones.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';
import type { RepositorioProductosSanitarios } from '../../puertos/repositorio-productos-sanitarios.js';

/** Lo que usan los casos de uso de la sanidad. */
export interface DependenciasDeSanidad {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioAplicaciones;
  consultas: ConsultasAplicaciones;
  animales: RepositorioAnimales;
  productos: RepositorioProductosSanitarios;
  jornadas: RepositorioJornadas;
  inventario: InventarioDeGanaderia;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function aplicacionExistente(
  repositorio: RepositorioAplicaciones,
  id: string,
): Promise<AplicacionSanitaria> {
  const aplicacion = await repositorio.buscar(Identificador.desde(id));
  if (!aplicacion) throw new RecursoNoEncontrado('La aplicación');
  return aplicacion;
}
