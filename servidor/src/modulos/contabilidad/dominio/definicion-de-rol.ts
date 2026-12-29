import type { Rubro } from './rubros.js';

/** Las cuentas que admite una llave de un rol, cuando no son las mismas para todas. */
export interface CuentasDeLlave {
  /** `null` = cualquier rubro. */
  soloRubros: readonly Rubro[] | null;
  /** Nunca una cuenta de ingresos, sea cual sea su rubro. */
  sinIngresos: boolean;
  /** Solo una cuenta de resultados de naturaleza acreedora. */
  soloIngresos?: boolean;
  /**
   * Qué pasa sin enlace propio, dicho para el usuario y como para completar «Sin cuenta propia, …». Sin esto, el hecho
   * de esa llave usa la cuenta general o queda por contabilizar.
   */
  siFalta?: string;
}

/** Cómo se usa un rol de sistema: quién lo necesita y qué lleva (`docs/modulos/diseno-contabilidad.md` §3.9). */
export interface DefinicionDeRol {
  nombre: string;
  /** Las claves de los módulos que lo usan; la pantalla de enlaces lo enseña si alguno está activo. */
  modulos: readonly string[];
  /** Además, estos módulos tienen que estar activos (todos): el efectivo de un retiro sale de una cuenta del banco. */
  exige: readonly string[];
  /** Si se puede enlazar por llave (cuenta bancaria, categoría, regla…); sin llave rige para todas. */
  admiteLlave: boolean;
  /** Qué elige la llave (para la pantalla): «Cuenta bancaria», «Categoría de proveedor»… */
  nombreDeLlave: string | null;
  /**
   * Un auxiliar lleva el detalle de la cuenta: al enlazarla queda marcada como cuenta de control. Lo es solo si un módulo
   * responde su saldo por rol y llave, ese módulo registra lo que lo aumenta y lo que lo extingue, y nadie necesita
   * partida manual en la cuenta en la operación normal (dictamen del contador, §5.3).
   */
  esDeAuxiliar: boolean;
  /** Sin enlace el hecho se contabiliza igual con otra regla (p. ej. el IVA no acreditable va al costo de la línea). */
  opcional: boolean;
  /** Solo en los opcionales: qué pasa sin enlace, dicho para el usuario («el IVA no acreditable se suma al costo…»). */
  siFalta: string | null;
  /**
   * La llave del hecho puede venir vacía (proveedor sin categoría, caja chica sin fondo), así que la cuenta general es
   * obligatoria aunque cada registro tenga la suya.
   */
  generalObligatoria: boolean;
  /** Solo aplica a ciertas empresas (crédito fiscal, sociedades, NIIF…): sin dato fiscal para decidirlo, se exige al llegar el primer hecho. */
  segunOperacion: boolean;
  /** Solo admite una cuenta de resultados de naturaleza acreedora (de ingreso). */
  soloIngresos: boolean;
  /** Nunca una cuenta de ingresos, con o sin llave (es un gasto). */
  sinIngresos: boolean;
  /**
   * Con `sinIngresos`: decide el rubro, y la naturaleza acreedora solo si la cuenta no tiene rubro. Así una cuenta
   * acreedora de costo o gasto («Descuentos sobre compras») sí se admite.
   */
  ingresosPorRubro: boolean;
  /** Los únicos rubros de cuenta que admite; `null` = cualquiera. */
  soloRubros: readonly Rubro[] | null;
  /** Las llaves con cuentas propias; `null` = todas siguen `soloRubros`. */
  cuentasPorLlave: Readonly<Record<string, CuentasDeLlave>> | null;
  /** No admite enlace general: cada enlace lleva su llave (una cuenta general escondería una causa en otra). */
  llaveObligatoria: boolean;
}

export interface OpcionesDeRol {
  llave?: string;
  exige?: readonly string[];
  auxiliar?: boolean;
  opcional?: boolean;
  siFalta?: string;
  generalObligatoria?: boolean;
  segunOperacion?: boolean;
  soloIngresos?: boolean;
  soloRubros?: readonly Rubro[];
  sinIngresos?: boolean;
  ingresosPorRubro?: boolean;
  llaveObligatoria?: boolean;
  cuentasPorLlave?: Readonly<Record<string, CuentasDeLlave>>;
}

const POR_OMISION = {
  auxiliar: false,
  opcional: false,
  generalObligatoria: false,
  segunOperacion: false,
  soloIngresos: false,
  soloRubros: null,
  sinIngresos: false,
  ingresosPorRubro: false,
  exige: [],
  llaveObligatoria: false,
  cuentasPorLlave: null,
};

/** Un rol con sus valores por omisión. */
export const rol = (nombre: string, modulos: readonly string[], opciones: OpcionesDeRol = {}): DefinicionDeRol => {
  const propias = { ...POR_OMISION, ...opciones };
  return {
    nombre,
    modulos,
    exige: propias.exige,
    admiteLlave: propias.llave !== undefined,
    nombreDeLlave: propias.llave ?? null,
    esDeAuxiliar: propias.auxiliar,
    opcional: propias.opcional,
    siFalta: propias.opcional ? (propias.siFalta ?? null) : null,
    generalObligatoria: propias.generalObligatoria,
    segunOperacion: propias.segunOperacion,
    soloIngresos: propias.soloIngresos,
    soloRubros: propias.soloRubros,
    sinIngresos: propias.sinIngresos,
    ingresosPorRubro: propias.ingresosPorRubro,
    llaveObligatoria: propias.llaveObligatoria,
    cuentasPorLlave: propias.cuentasPorLlave,
  };
};
