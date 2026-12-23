import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { RepositorioTraslados } from '../../puertos/repositorio-traslados.js';
import type { Cierres } from '../../puertos/cierres.js';
import type { LectorDePrimerMes } from '../../puertos/lector-de-primer-mes.js';
import type { LectorDeTopes } from '../../puertos/lector-de-topes.js';
import type { RepositorioSaldosIniciales } from '../../puertos/repositorio-saldos-iniciales.js';
import type { RepositorioCostos } from '../../puertos/repositorio-costos.js';
import type { RepositorioTramos } from '../../puertos/repositorio-tramos.js';
import type { DependenciasDeActivos } from './dependencias-de-activos.js';

/**
 * Lo que usan «poner en uso» (uno o varios) y «quitar de uso»: lo de los activos más sus costos, sus tramos, los cierres
 * y lo que pide fijar la ubicación al ponerlos disponibles (traslados, boleta y eventos).
 */
export interface DependenciasDeUso extends Pick<
  DependenciasDeActivos,
  | 'unidadDeTrabajo'
  | 'repositorio'
  | 'consultas'
  | 'clases'
  | 'auditoria'
  | 'ubicaciones'
  | 'correlativos'
  | 'reloj'
  | 'cargaInicial'
> {
  costos: RepositorioCostos;
  tramos: RepositorioTramos;
  saldos: Pick<RepositorioSaldosIniciales, 'fiscalDeActivo'>;
  cierres: Cierres;
  topes: LectorDeTopes;
  primerMes: LectorDePrimerMes;
  traslados: RepositorioTraslados;
  publicadorEventos: PublicadorEventos;
}

/** Quitar de uso no mueve activos de lugar: no necesita los traslados, pero sí avisa a Contabilidad. */
export type DependenciasDeQuitarDeUso = Omit<DependenciasDeUso, 'traslados'>;
