import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { TipoDeCambio } from '../../../core/compartido/dominio/tipo-de-cambio.js';
import type {
  OperacionConTipoPorRevisar,
  PartidaEnMonedaExtranjera,
} from '../../../core/contratos/multimoneda.contratos.js';
import type { NombreDelMetodo } from '../../dominio/metodos/metodo-de-diferencial.js';
import type { RegimenDeLaEmpresa } from '../../dominio/sugerencia-fiscal.js';

/** Un rango de fechas, ambas incluidas (`AAAA-MM-DD`). */
export interface RangoDeFechas {
  desde: string;
  hasta: string;
}

/** Lo que dicen los demás módulos activos (`preguntarATodos`): sus hechos, sin calcular nada. */
export interface PreguntasALosModulos {
  partidas(operador: Operador, rango: RangoDeFechas): Promise<PartidaEnMonedaExtranjera[]>;
  operaciones(operador: Operador, rango: RangoDeFechas): Promise<OperacionConTipoPorRevisar[]>;
}

/** El tipo de cambio que rige en un día y el día del que sale (puede ser anterior, hasta 7 días). */
export interface TipoDelDia {
  tipo: TipoDeCambio;
  fechaDelTipo: string;
}

/** Los tipos de cambio de la instalación; `null` si no hay uno utilizable para la fecha. */
export interface TiposDelDia {
  vigente(moneda: string, fecha: string): Promise<TipoDelDia | null>;
}

/** El régimen fiscal de la empresa en una fecha; `null` si el Libro de compras no está activo o no lo conoce. */
export interface RegimenEnLaFecha {
  en(operador: Operador, fecha: string): Promise<RegimenDeLaEmpresa | null>;
}

/** El método del diferencial de la empresa (`multimoneda.diferencial.metodo`). */
export interface MetodoDeLaEmpresa {
  de(operador: Operador): Promise<NombreDelMetodo>;
}
