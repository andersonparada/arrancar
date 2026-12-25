import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { SembrarConceptosDeCaja } from '../conceptos-de-caja/sembrar-conceptos-de-caja.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type {
  BancosDeLaCuenta,
  ConceptosDeGasto,
  ConsultasDeSalidasDeValores,
  ConteosDelDinero,
  NumeradorDeSalidas,
  RepositorioDeSalidasDeValores,
} from '../../puertos/puertos-de-salidas.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export const RECURSO_DE_SALIDAS = 'cuentas-por-cobrar.salidas-de-valores';

export interface DependenciasDeSalidas {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
  periodos: PeriodosContables;
  salidas: RepositorioDeSalidasDeValores;
  lecturas: ConsultasDeSalidasDeValores;
  numerador: NumeradorDeSalidas;
  dinero: Pick<DineroGuardado, 'menorSaldo'>;
  conteos: ConteosDelDinero;
  bancos: BancosDeLaCuenta;
  conceptos: ConceptosDeGasto;
  /** La lista inicial de conceptos: quien no lleva caja no la recibe por otro lado. */
  semillaDeConceptos: Pick<SembrarConceptosDeCaja, 'ejecutar'>;
}
