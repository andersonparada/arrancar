import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { TiposDeCambioDeBancos } from '../../puertos/puertos-de-moneda.js';
import type { ConsultasDeTotalesPorConcepto } from '../../puertos/consultas-de-totales-por-concepto.js';

/** Lo que usan los dos reportes por concepto: solo lectura, con la unidad de trabajo, las consultas y los tipos de cambio. */
export interface DependenciasDeReportesPorConcepto {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeTotalesPorConcepto;
  /** Solo el flujo de efectivo los usa: revalúa el efectivo en moneda extranjera. */
  tiposDeCambio: TiposDeCambioDeBancos;
  reloj: Reloj;
}
