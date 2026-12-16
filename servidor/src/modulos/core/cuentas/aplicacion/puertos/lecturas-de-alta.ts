import type { EstadoDeInstalacionDto } from '../dto/estado-de-alta.dto.js';

/** Una clave de configuración que un cálculo necesita para operar. */
export interface ClaveRequerida {
  clave: string;
  descripcion: string;
}

/** Cada clave pedida de cada empresa activa de la cuenta, con solo si tiene valor en la empresa o en la cuenta. */
export interface FilaDeAlta {
  empresaId: string;
  clave: string;
  definida: boolean;
}

export interface EntradaDeSoporte {
  usuarioId: string;
  cuentaId: string;
  direccionIp: string | null;
}

/**
 * Lee del core, dentro de la transacción de soporte en curso, lo que la guía de alta necesita y deja el rastro de
 * la consulta en la bitácora de superacceso en esa misma transacción.
 */
export interface LecturasDeAlta {
  /** Fija los tiempos de espera de las consultas: se llama antes de la primera lectura de la transacción. */
  fijarTiempos(): Promise<void>;
  /** `core.estado_de_alta_de_la_cuenta`: exige superacceso en la transacción; nunca entrega valores. */
  filasDeAlta(cuentaId: string, claves: readonly string[]): Promise<FilaDeAlta[]>;
  registrarConsulta(entrada: EntradaDeSoporte): Promise<void>;
}

/** Lo que dicen los módulos instalados y la configuración de la instalación. */
export interface CatalogoDeAlta {
  /** Solo las variables marcadas `requeridaParaOperar` de los módulos activos. */
  requeridas(modulosActivos: ReadonlySet<string>): ClaveRequerida[];
  /** Estados de la instalación de los módulos activos (y los de core). Si uno falla lanza `FalloDeEstadoDeModulo`. */
  estadosDeLaInstalacion(modulosActivos: ReadonlySet<string>): Promise<EstadoDeInstalacionDto[]>;
}

/** Un gancho `estadoDeLaInstalacion` que falló: lleva la clave del módulo para registrarla, sin el mensaje. */
export class FalloDeEstadoDeModulo extends Error {
  constructor(
    readonly modulo: string,
    readonly causa: unknown,
  ) {
    super(`Falló el estado de la instalación de ${modulo}`);
  }
}

/** Escribe en el registro solo la clave del módulo y el SQLSTATE; nunca el mensaje del error. */
export interface RegistroDeFallosDeAlta {
  fallo(datos: { modulo: string; error: unknown }): void;
}

/** El nivel instalación de la configuración, que la función de la base no entrega. */
export interface ValoresDeInstalacionParaAlta {
  guiaActiva(): Promise<boolean>;
  /** Alguna de estas claves tiene valor (no nulo ni vacío) en la instalación. */
  definidasEnLaInstalacion(claves: readonly string[]): Promise<Set<string>>;
}
