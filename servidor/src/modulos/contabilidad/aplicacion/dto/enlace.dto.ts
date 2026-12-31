import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';

/** Un enlace tal como lo ve el usuario: el rol, su llave y la cuenta elegida. */
export interface EnlaceDto {
  id: string;
  rol: RolDeCuenta;
  /** El id del registro del otro módulo; nulo = rige para todo el rol. */
  llave: string | null;
  /** El nombre con que se mostró al enlazar (sirve si el registro ya no existe). */
  llaveNombre: string | null;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  /** Algo que revisar de la cuenta elegida, sin impedir el enlace (`dominio/aviso-de-enlace.ts`). */
  aviso: string | null;
}

/** Un enlace de fábrica que la empresa todavía no tiene; se le ofrece y ella decide. */
export interface PropuestaDeEnlaceDto {
  rol: RolDeCuenta;
  llave: string;
  llaveNombre: string;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  /** Lo que conviene saber antes de aceptarlo. */
  advertencia: string | null;
}

/** Un rol de sistema de los módulos activos, con lo que ya está enlazado. */
export interface RolDeEnlaceDto {
  rol: RolDeCuenta;
  nombre: string;
  modulos: readonly string[];
  /**
   * Bajo qué encabezado se muestra: el primer módulo activo que lo usa, o `guardados` si ya no lo pide ningún módulo
   * activo y solo sale porque tiene cuentas enlazadas.
   */
  grupo: { clave: string; nombre: string };
  /** Lo usa casi cualquier empresa con el módulo; si no, solo según su operación. Solo orienta. */
  haceFalta: boolean;
  /** Completa la frase «Se usa cuando…». */
  seUsaCuando: string;
  admiteLlave: boolean;
  nombreDeLlave: string | null;
  esDeAuxiliar: boolean;
  opcional: boolean;
  siFalta: string | null;
  generalObligatoria: boolean;
  segunOperacion: boolean;
  soloRubros: readonly string[] | null;
  /** Solo cuentas de ingresos (de resultados y acreedoras). */
  soloIngresos: boolean;
  /** Nunca una cuenta de ingresos. */
  sinIngresos: boolean;
  /** Con `sinIngresos`: la naturaleza acreedora solo cuenta si la cuenta no tiene rubro. */
  ingresosPorRubro: boolean;
  llaveObligatoria: boolean;
  /** Las llaves con cuentas propias, para que la pantalla filtre las que ofrece. */
  cuentasPorLlave: Readonly<
    Record<
      string,
      { soloRubros: readonly string[] | null; sinIngresos: boolean; soloIngresos?: boolean; siFalta?: string }
    >
  > | null;
  enlaces: EnlaceDto[];
}

/** Lo que se recibe al enlazar un rol (la llave es el id del registro del otro módulo); ya validado en su forma. */
export interface SolicitudDeEnlace {
  llave: string | null;
  cuentaId: string;
}

/** Lo que se lee de una fila del Excel: la llave va por su nombre. */
export interface SolicitudDeEnlaceDeExcel {
  rol: RolDeCuenta;
  llaveNombre: string | null;
  cuentaId: string;
}
