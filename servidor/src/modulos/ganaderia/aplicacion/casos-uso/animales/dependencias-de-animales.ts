import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import type { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasAnimales } from '../../puertos/consultas-animales.js';
import type { ConsultasFierros } from '../../puertos/consultas-fierros.js';
import type { ConsultasRazas } from '../../puertos/consultas-razas.js';
import type { HistorialesDelAnimal } from '../../puertos/historiales-del-animal.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { PesosRecientes } from '../../puertos/pesos-recientes.js';
import type { PertenenciasALotes } from '../../puertos/pertenencias-a-lotes.js';
import type { ParcelasDeGanaderia } from '../../puertos/parcelas-de-ganaderia.js';
import type { LocalidadesVisibles, TercerosDeLaCuenta } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioPartos } from '../../puertos/repositorio-de-reproduccion.js';
import type { RepositorioPesajes } from '../../puertos/repositorio-pesajes.js';

/** Lo que usan los casos de uso de los animales. */
export interface DependenciasDeAnimales {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioAnimales;
  historiales: HistorialesDelAnimal;
  consultas: ConsultasAnimales;
  auditoria: Auditoria;
  reloj: Reloj;
  configuracion: ConfiguracionDeGanaderia;
  localidades: LocalidadesVisibles;
  terceros: TercerosDeLaCuenta;
  razas: ConsultasRazas;
  fierros: ConsultasFierros;
  parcelas: ParcelasDeGanaderia;
  /** Para poner el animal en su lote al darlo de alta. */
  lotes: RepositorioLotes;
  pertenencias: PertenenciasALotes;
  /** Para el peso al alta (el primer pesaje) y para saber si el animal ya tiene pesajes. */
  pesajes: RepositorioPesajes;
  /** Los partos de la madre, para proponer su categoría (la primera vez que pare, `vaca`). */
  partos: RepositorioPartos;
  publicadorDeEventos: PublicadorEventos;
  /** Rechaza lo que cambie las existencias de una fecha ya cerrada (§3.11). */
  cierre: RevisorDelCierre;
  /** Los últimos pesajes de cada animal, para el último peso y la ganancia de la lista. */
  pesos: PesosRecientes;
  /** Los pesos de la lista exigen `ganaderia.pesajes.ver`. */
  permisos: PermisosDelOperador;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function animalExistente(repositorio: RepositorioAnimales, id: string): Promise<Animal> {
  const animal = await repositorio.buscar(Identificador.desde(id));
  if (!animal) throw new RecursoNoEncontrado('El animal');
  return animal;
}
