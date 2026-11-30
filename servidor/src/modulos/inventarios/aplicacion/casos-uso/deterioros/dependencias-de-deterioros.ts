import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { DocumentoInvalido, FechaAnteriorAlInicio, MesCerrado } from '../../../dominio/errores-de-kardex.js';
import { esUltimoDiaDelMes } from '../../../dominio/deterioro.js';
import { DeterioroPosteriorVigente, DeterioroSinVisionCompleta } from '../../../dominio/errores-de-deterioro.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import type { CargaInicial, MesesCerrados } from '../../puertos/entorno-del-kardex.js';
import type {
  ConsultasDeDeterioros,
  DeterioroGuardado,
  RepositorioDeDeterioros,
} from '../../puertos/repositorio-de-deterioros.js';

/** El recurso de la auditoría de los deterioros. */
export const RECURSO_DE_DETERIOROS = 'inventarios.deterioros';

/** La clave del correlativo del número del deterioro. */
export const CORRELATIVO_DE_DETERIOROS = 'inventarios.deterioros';

/** Lo que usan los casos de uso del deterioro a valor neto realizable. */
export interface DependenciasDeDeterioros {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  correlativos: Correlativos;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  cierres: MesesCerrados;
  cargaInicial: CargaInicial;
  deterioros: RepositorioDeDeterioros;
  consultas: ConsultasDeDeterioros;
}

/**
 * La fecha de un deterioro: el último día de un mes que ya empezó (el en curso o uno anterior), no anterior al inicio
 * de la empresa y de un mes que todavía no se cerró.
 * @throws DocumentoInvalido, FechaAnteriorAlInicio, MesCerrado.
 */
export async function exigirFechaDeDeterioro(
  dependencias: DependenciasDeDeterioros,
  operador: Operador,
  fecha: string,
): Promise<void> {
  const { reloj, cargaInicial, cierres } = dependencias;
  if (!esUltimoDiaDelMes(fecha)) throw new DocumentoInvalido('El deterioro se registra al último día de un mes.');
  if (periodoDe(fecha) > periodoDe(await reloj.hoy(operador))) {
    throw new DocumentoInvalido('El mes de la fecha todavía no llega.');
  }
  const { fechaDeInicio } = await cargaInicial.obtener(operador);
  if (fechaDeInicio && fecha < fechaDeInicio) throw new FechaAnteriorAlInicio(fechaDeInicio);
  if (await cierres.estaCerrado(periodoDe(fecha))) throw new MesCerrado(periodoDe(fecha));
}

/** @throws RecursoNoEncontrado si no existe. */
export async function buscarDeterioro(
  dependencias: DependenciasDeDeterioros,
  id: string,
  bloqueo?: 'exclusivo',
): Promise<DeterioroGuardado> {
  const deterioro = await dependencias.deterioros.buscar(id, bloqueo);
  if (!deterioro) throw new RecursoNoEncontrado('El deterioro');
  return deterioro;
}

/**
 * Registrar y anular trabajan con el valor del kardex de toda la empresa: exigen ver todas las bodegas y los costos.
 * @throws DeterioroSinVisionCompleta
 */
export function exigirVisionCompleta(vista: VistaDelKardex): void {
  if (!vista.verCostos || !vista.veTodasLasBodegas) throw new DeterioroSinVisionCompleta();
}

/**
 * La estimación de las fechas posteriores no se revisa aquí: si las hay vigentes, se trabaja con la última fecha.
 * @throws DeterioroPosteriorVigente
 */
export async function exigirSinVigentesPosteriores(
  dependencias: DependenciasDeDeterioros,
  articuloId: string,
  fecha: string,
): Promise<void> {
  if (await dependencias.deterioros.hayVigentesPosteriores(articuloId, fecha)) throw new DeterioroPosteriorVigente();
}
