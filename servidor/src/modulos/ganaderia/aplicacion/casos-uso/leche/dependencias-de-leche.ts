import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { ControlLechero } from '../../../dominio/control-lechero.js';
import type { Ordeno } from '../../../dominio/ordeno.js';
import type { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasAplicaciones } from '../../puertos/consultas-aplicaciones.js';
import type { ConsultasDeLeche } from '../../puertos/consultas-de-leche.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { ConfiguracionDeLeche, RegimenDeLaEmpresa } from '../../puertos/referencias-de-leche.js';
import type { LocalidadesVisibles, TercerosDeLaCuenta } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioControlesLecheros, RepositorioOrdenos } from '../../puertos/repositorio-de-leche.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';

/** Lo que usan los casos de uso de los ordeños y sus entregas. */
export interface DependenciasDeOrdenos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioOrdenos;
  consultas: ConsultasDeLeche;
  localidades: LocalidadesVisibles;
  terceros: TercerosDeLaCuenta;
  configuracion: ConfiguracionDeGanaderia;
  /** Para saber cuántas hembras de la finca siguen en retiro de leche el día del ordeño. */
  aplicaciones: ConsultasAplicaciones;
  regimen: RegimenDeLaEmpresa;
  publicadorDeEventos: PublicadorEventos;
  auditoria: Auditoria;
  reloj: Reloj;
  /** Rechaza lo que cambie las existencias de una fecha ya cerrada (§3.11). */
  cierre: RevisorDelCierre;
}

/** Lo que usan los casos de uso del control lechero por hembra. */
export interface DependenciasDeControles {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioControlesLecheros;
  consultas: ConsultasDeLeche;
  animales: RepositorioAnimales;
  jornadas: RepositorioJornadas;
  aplicaciones: ConsultasAplicaciones;
  configuracion: ConfiguracionDeLeche;
  permisos: PermisosDelOperador;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function ordenoExistente(repositorio: DependenciasDeOrdenos['repositorio'], id: string): Promise<Ordeno> {
  const ordeno = await repositorio.buscar(Identificador.desde(id));
  if (!ordeno) throw new RecursoNoEncontrado('El ordeño');
  return ordeno;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function controlExistente(
  repositorio: DependenciasDeControles['repositorio'],
  id: string,
): Promise<ControlLechero> {
  const control = await repositorio.buscar(Identificador.desde(id));
  if (!control) throw new RecursoNoEncontrado('El control lechero');
  return control;
}
