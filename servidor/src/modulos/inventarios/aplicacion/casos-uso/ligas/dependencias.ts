import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { LectorDePoliticaDeAjustes } from '../../puertos/entorno-de-ajustes.js';
import type {
  BajasPorFacturar,
  LigasPorFacturar,
  PoliticaDeLigas,
  VecinosDeLaLiga,
} from '../../puertos/ligas-por-facturar.js';
import type { LineasDeCompra } from '../../puertos/lineas-de-compra.js';
import type { DependenciasDeEntradasPorFacturar } from '../entradas-por-facturar/dependencias.js';

export const RECURSO_DE_LIGAS = 'inventarios.facturas-de-entradas';
export const RECURSO_DE_BAJAS = 'inventarios.bajas-por-facturar';

/** Lo que usan ligar, desligar y dar de baja, además de lo de «Me llegó». */
export interface DependenciasDeLigas extends DependenciasDeEntradasPorFacturar {
  lineas: LineasDeCompra;
  ligas: LigasPorFacturar;
  bajas: BajasPorFacturar;
  vecinos: VecinosDeLaLiga;
  politicaDeLigas: PoliticaDeLigas;
  modulosActivos: ModulosActivosDeLaCuenta;
  /** «Sobre lo propio» sigue la regla de los ajustes. */
  politicaDeAjustes: LectorDePoliticaDeAjustes;
}
