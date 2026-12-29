import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioRegistrosDiarios } from '../../puertos/repositorio-registros-diarios.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import type { RetirosDeLotes } from '../../puertos/retiros-de-lotes.js';
import type { SalidasDeLote } from '../bajas/salidas-de-lote.js';
import type { RevisorDelCierre } from '../cierre/revisor-del-cierre.js';

/** Lo que usan los casos de uso del libro de cabezas de los lotes. */
export interface DependenciasDeMovimientos {
  unidadDeTrabajo: UnidadDeTrabajo;
  lotes: RepositorioLotes;
  movimientos: RepositorioMovimientosDeLote;
  configuracion: ConfiguracionDeGanaderia;
  /** El retiro de carne que se lleva quien pasa de un lote a otro. */
  retiros: RetirosDeLotes;
  /** Las muertes que pasan el tope son bajas con causa. */
  salidas: SalidasDeLote;
  cierre: RevisorDelCierre;
  /** Los huevos anotados del lote: no dejan anular la entrada de las aves que los pusieron. */
  registros?: Pick<RepositorioRegistrosDiarios, 'delLote'>;
  auditoria: Auditoria;
  reloj: Reloj;
}
