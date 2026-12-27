import type { RetirosDeLotes } from '../../puertos/retiros-de-lotes.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Baja } from '../../../dominio/baja.js';
import type { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';
import type { ConsultasAplicaciones } from '../../puertos/consultas-aplicaciones.js';
import type { ConsultasBajas, ConsultasVentas, DocumentosDeRespaldo } from '../../puertos/consultas-de-salidas.js';
import type { PermisosDelOperador } from '../../puertos/eventos-de-jornadas.js';
import type { RegimenDeLaEmpresa } from '../../puertos/referencias-de-leche.js';
import type { RepositorioAnimales } from '../../puertos/repositorio-animales.js';
import type { RepositorioBajas } from '../../puertos/repositorio-de-salidas.js';
import type { VidaEnElHato } from '../../puertos/vida-en-el-hato.js';

/** Lo que usan los casos de uso de las bajas y el servicio que saca animales del hato. */
export interface DependenciasDeBajas {
  /** El libro de cabezas y los lotes: para las bajas de cabezas de un lote. */
  movimientos: RepositorioMovimientosDeLote;
  lotes: RepositorioLotes;
  /** Para el retiro de carne de un lote. */
  retiros: RetirosDeLotes;
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioBajas;
  consultas: ConsultasBajas;
  /** Para mostrar la venta de la que salió el animal. */
  ventas: ConsultasVentas;
  animales: RepositorioAnimales;
  vida: VidaEnElHato;
  /** Para el retiro de carne del animal. */
  aplicaciones: ConsultasAplicaciones;
  permisos: PermisosDelOperador;
  documentos: DocumentosDeRespaldo;
  regimen: RegimenDeLaEmpresa;
  auditoria: Auditoria;
  reloj: Reloj;
  publicadorDeEventos: PublicadorEventos;
  /** Rechaza lo que cambie las existencias de una fecha ya cerrada (§3.11). */
  cierre: RevisorDelCierre;
}

/** Lo que hace falta para sacar y devolver cabezas de un lote. */
export type DependenciasDeSalidasDeLote = Pick<
  DependenciasDeBajas,
  'repositorio' | 'movimientos' | 'lotes' | 'consultas' | 'auditoria' | 'publicadorDeEventos'
>;

/** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
export async function bajaExistente(repositorio: RepositorioBajas, id: string): Promise<Baja> {
  const baja = await repositorio.buscar(Identificador.desde(id));
  if (!baja) throw new RecursoNoEncontrado('La baja');
  return baja;
}
