import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Conteo } from '../../../dominio/conteo.js';
import type { ResultadoDeBaja, SolicitudDeBaja, SolicitudDeBajaDeLote } from '../../dto/baja.dto.js';
import type { LibroDeLoteDto, SolicitudDeEntrada } from '../../dto/movimiento-de-lote.dto.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { CabezasDelHato } from '../../puertos/cabezas-del-hato.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasConteos } from '../../puertos/consultas-conteos.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { ParcelasDeGanaderia } from '../../puertos/parcelas-de-ganaderia.js';
import type { LocalidadesVisibles } from '../../puertos/referencias-de-establecimientos.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioConteos } from '../../puertos/repositorio-conteos.js';
import type { RepositorioJornadas } from '../../puertos/repositorio-jornadas.js';
import type { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';

/** Lo que el faltante de un conteo necesita del caso de uso de las bajas, que corre en la misma transacción. */
export interface BajaDeUnFaltante {
  ejecutar(operador: Operador, solicitud: SolicitudDeBaja | SolicitudDeBajaDeLote): Promise<ResultadoDeBaja>;
}

/** Lo que el sobrante de un lote necesita de las entradas de cabezas, en la misma transacción. */
export interface EntradaDeUnSobrante {
  ejecutar(operador: Operador, entrada: { loteId: string; solicitud: SolicitudDeEntrada }): Promise<LibroDeLoteDto>;
}

/** Lo que usan los casos de uso del conteo físico. */
export interface DependenciasDeConteos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioConteos;
  consultas: ConsultasConteos;
  /** La foto del sistema y los animales que había en la finca ese día. */
  hato: CabezasDelHato;
  localidades: LocalidadesVisibles;
  jornadas: RepositorioJornadas;
  animales: RepositorioAnimales;
  parcelas: ParcelasDeGanaderia;
  configuracion: ConfiguracionDeGanaderia;
  /** Rechaza cerrar o anular un conteo con fecha dentro del cierre de Ganadería (§3.11). */
  cierre: RevisorDelCierre;
  permisos: PermisosDelOperador;
  /** `RegistrarBaja`: el faltante confirmado es una baja de extravío o robo. */
  bajas: BajaDeUnFaltante;
  /** Los lotes por cabezas que se cuentan y su libro. */
  lotes: RepositorioLotes;
  libro: RepositorioMovimientosDeLote;
  /** `RegistrarEntradaDeCabezas`: el sobrante confirmado de un lote es otra alta. */
  entradas: EntradaDeUnSobrante;
  auditoria: Auditoria;
  reloj: Reloj;
}

/** Como `conteoExistente`, pero bloquea la fila: todo caso de uso que cambia el conteo pasa por aquí. */
export async function conteoParaActualizar(repositorio: RepositorioConteos, id: string): Promise<Conteo> {
  const conteo = await repositorio.buscarParaActualizar(Identificador.desde(id));
  if (!conteo) throw new RecursoNoEncontrado('El conteo');
  return conteo;
}

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function conteoExistente(repositorio: RepositorioConteos, id: string): Promise<Conteo> {
  const conteo = await repositorio.buscar(Identificador.desde(id));
  if (!conteo) throw new RecursoNoEncontrado('El conteo');
  return conteo;
}
