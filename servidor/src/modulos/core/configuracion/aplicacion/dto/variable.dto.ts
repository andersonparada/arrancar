import type { NivelConfiguracion } from '../../../modulos-sistema/definicion-modulo.js';
import type { DestinoConfiguracion } from '../../dominio/destino.js';
import type { OrigenValor, ValoresPorNivel } from '../resolucion.js';

export type ValorDeOpcion = string | number;

export interface OpcionDeVariable {
  /** Lo que se guarda, con su tipo (`30` es número y `'reales'` texto). */
  valor: ValorDeOpcion;
  etiqueta: string;
}

/** Con qué se edita la variable. `opcion` es elegir una de la lista; `opciones`, marcar varias. */
export type ControlDeVariable =
  | { tipo: 'si_no' | 'numero' | 'texto' | 'fecha' | 'otro' }
  | { tipo: 'opcion' | 'opciones'; opciones: OpcionDeVariable[] };

/** Una variable con su valor en cada nivel y el que se aplica. */
export interface VariableDto {
  clave: string;
  descripcion: string;
  niveles: NivelConfiguracion[];
  predeterminado: unknown;
  control: ControlDeVariable;
  valores: ValoresPorNivel;
  efectivo: unknown;
  origen: OrigenValor;
  /** Cambiarla exige un motivo (`motivo` en el cuerpo del PUT o en la query del DELETE). */
  auditada: boolean;
  /** El esquema acepta `null`: se puede guardar vacía, que no es lo mismo que heredar. */
  admiteBlanco: boolean;
}

/** Para quién se consulta o cambia la configuración. */
export interface Alcance {
  destino: DestinoConfiguracion;
  /** Sin módulos, cuentan las variables de todos los instalados. */
  modulosActivos?: ReadonlySet<string>;
}
