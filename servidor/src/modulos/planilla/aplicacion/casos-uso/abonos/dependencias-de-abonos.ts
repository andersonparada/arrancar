import type { RetencionesDeLaPlanilla } from '../../puertos/puertos-de-retenciones-de-la-planilla.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { NovedadesDeDescuentos, RepositorioDeCondonaciones } from '../../puertos/puertos-de-condonaciones.js';
import type { PoliticaDeTrabajadores } from '../../puertos/puertos-de-la-ficha.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import type { DependenciasDeEventosDeAbonos } from './eventos-de-abonos.js';
import type { RepositorioDeAbonos } from '../../puertos/puertos-de-abonos.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import type { ConsultasDeDevoluciones, RepositorioDeAutorizaciones } from '../../puertos/puertos-de-embargos.js';
import type { LectorDeRetenciones, PoliticasDeRetenciones } from '../../puertos/puertos-de-retenciones.js';
import type { DependenciasDeDescuentos } from '../descuentos/dependencias-de-descuentos.js';

/** Lo que usan los casos de uso de los abonos: lo de los descuentos, sus abonos, el reloj, los períodos, Bancos y los eventos. */
export interface DependenciasDeAbonos
  extends DependenciasDeDescuentos, Omit<DependenciasDeEventosDeAbonos, 'consultas'> {
  abonos: RepositorioDeAbonos;
  reloj: Reloj;
  periodos: PeriodosContables;
  politicas: Pick<PoliticasDeAnticipos, 'anularAbonoDeDescuentoCubierto' | 'separacionDeFunciones'>;
  bancos: Pick<OrdenesABancos, 'estaActivo' | 'registrarNota' | 'anularMovimiento' | 'cuentaDelMovimiento'>;
}

/** Lo que usan los reintegros: lo de los abonos, las novedades, los cheques y la política de cómo se devuelve. */
export interface DependenciasDeReintegros extends Omit<DependenciasDeAbonos, 'bancos' | 'politicas'> {
  bancos: DependenciasDeAbonos['bancos'] & Pick<OrdenesABancos, 'emitirCheque' | 'evaluarAprobacion'>;
  novedadesDeDescuentos: NovedadesDeDescuentos;
  devoluciones: ConsultasDeDevoluciones;
  /** Para medir otra vez lo retenido de más antes de entregarlo. */
  loRetenido: LectorDeRetenciones;
  politicasDeRetenciones: PoliticasDeRetenciones;
  autorizaciones: Pick<RepositorioDeAutorizaciones, 'obtener'>;
  retenciones: Pick<RetencionesDeLaPlanilla, 'noCabeEnSuPlanilla'>;
  finiquito: Pick<PoliticaDeTrabajadores, 'finiquitoHabilitado'>;
  condonaciones: Pick<RepositorioDeCondonaciones, 'hayPosteriorA'>;
  politicas: Pick<PoliticasDeAnticipos, 'formaDeReintegro' | 'separacionDeFunciones'>;
}
