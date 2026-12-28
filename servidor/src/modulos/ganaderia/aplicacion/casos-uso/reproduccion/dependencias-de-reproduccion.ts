import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Diagnostico } from '../../../dominio/diagnostico.js';
import type { Parto } from '../../../dominio/parto.js';
import type { Servicio } from '../../../dominio/servicio.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type {
  ConsultasDeDiagnosticos,
  ConsultasDePartos,
  ConsultasDeServicios,
} from '../../puertos/consultas-de-reproduccion.js';
import type {
  RepositorioDiagnosticos,
  RepositorioLactancias,
  RepositorioPartos,
  RepositorioServicios,
} from '../../puertos/repositorio-de-reproduccion.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { RepositorioDestetesDeCamada } from '../../puertos/repositorio-de-destetes-de-camada.js';
import type { RetirosDeLotes } from '../../puertos/retiros-de-lotes.js';
import type { DependenciasDeAnimales } from '../animales/dependencias-de-animales.js';

/** Lo que usan los casos de uso de la reproducción. */
export interface DependenciasDeReproduccion {
  unidadDeTrabajo: UnidadDeTrabajo;
  servicios: RepositorioServicios;
  diagnosticos: RepositorioDiagnosticos;
  partos: RepositorioPartos;
  lactancias: RepositorioLactancias;
  consultasDeServicios: ConsultasDeServicios;
  consultasDeDiagnosticos: ConsultasDeDiagnosticos;
  consultasDePartos: ConsultasDePartos;
  destetes: RepositorioDestetesDeCamada;
  /** El libro de cabezas: de él salen el peso de la camada y la mortalidad. */
  movimientos: RepositorioMovimientosDeLote;
  animales: RepositorioAnimales;
  jornadas: RepositorioJornadas;
  configuracion: ConfiguracionDeGanaderia;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** Lo que usan el parto y el destete, que además dan de alta animales o los reclasifican. */
export interface DependenciasDelHato extends DependenciasDeReproduccion {
  hato: DependenciasDeAnimales;
}

/** Lo que usan la camada de una cerda y su destete, que además escriben en el libro de cabezas de los lotes. */
export interface DependenciasDeCamada extends DependenciasDelHato {
  lotes: RepositorioLotes;
  /** El retiro que se llevan los lechones al destetarlos. */
  retiros: RetirosDeLotes;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function servicioExistente(repositorio: RepositorioServicios, id: string): Promise<Servicio> {
  const servicio = await repositorio.buscar(Identificador.desde(id));
  if (!servicio) throw new RecursoNoEncontrado('El servicio');
  return servicio;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function diagnosticoExistente(repositorio: RepositorioDiagnosticos, id: string): Promise<Diagnostico> {
  const diagnostico = await repositorio.buscar(Identificador.desde(id));
  if (!diagnostico) throw new RecursoNoEncontrado('El diagnóstico');
  return diagnostico;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function partoExistente(repositorio: RepositorioPartos, id: string): Promise<Parto> {
  const parto = await repositorio.buscar(Identificador.desde(id));
  if (!parto) throw new RecursoNoEncontrado('El parto');
  return parto;
}
