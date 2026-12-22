import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import type { DependenciasDeEventosDeAbonos } from './eventos-de-abonos.js';
import type { RepositorioDeAbonos } from '../../puertos/puertos-de-abonos.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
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
