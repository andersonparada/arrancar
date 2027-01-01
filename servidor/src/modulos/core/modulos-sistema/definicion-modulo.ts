import type { FastifyPluginAsync } from 'fastify';
import type { ZodType } from 'zod';
import type { AlcanceDeRegistros } from '../base-datos/alcance.js';
import type { ContextoEmpresa } from '../compartido/aplicacion/contexto-empresa.js';
import type { DefinicionPasoDePuestaEnMarcha } from './definicion-paso-de-puesta-en-marcha.js';
import type { RequisitoDeModulos } from './requisito-de-modulos.js';

export type { DefinicionPasoDePuestaEnMarcha };

/**
 * Lo que un módulo ya atiende en el servidor y todavía no tiene pantallas: no se ofrece (ni en los permisos que se
 * asignan ni en la configuración que se edita) hasta que se publica quitando la marca.
 */
export interface EnPreparacion {
  enPreparacion?: boolean;
}

export interface DefinicionPermiso extends RequisitoDeModulos, EnPreparacion {
  /** Clave con forma `<modulo>.<recurso>.<accion>` o `<modulo>.<accion>`. */
  clave: string;
  descripcion: string;
  /**
   * Configuración de servidor/instalación: solo la ve y la cambia el superacceso
   * (soporte). Ningún rol, ni siquiera uno con `accesoTotal`, lo recibe ni lo
   * puede asignar.
   */
  soloSuperacceso?: boolean;
  /**
   * Abre un dato reservado de una persona (sueldos, salud, embargos): «Marcar ver y exportar» al armar un rol no lo
   * marca; se marca a mano.
   */
  reservado?: boolean;
}

/**
 * Recurso cuyos registros se asignan uno por uno a los usuarios (permiso de datos).
 * El módulo dueño guarda las asignaciones en su propia tabla `accesos_a_<plural>` y sus
 * tablas llevan las políticas de `core/base-datos/alcance.ts` construidas con `alcance`;
 * así PostgreSQL oculta los registros no asignados.
 */
export interface DefinicionRecursoConAlcance {
  /** Clave del recurso, p. ej. `bancos.cuentas`. */
  clave: string;
  descripcion: string;
  /** Permiso del mismo módulo que da acceso a todos los registros del recurso. */
  permisoVerTodos: string;
  /**
   * Permiso del mismo módulo que abre la ventana de asignación: quien lo tiene ve todos los
   * registros del recurso solo en esa ventana y puede asignarlos a cualquier miembro de la empresa.
   */
  permisoAsignar: string;
  /** Dónde están las asignaciones; `alcance.recurso` debe ser igual a `clave`. */
  alcance: AlcanceDeRegistros;
}

/** Acciones por recurso, con la clave completa del recurso: `{ 'bancos.conceptos': ['crear', 'editar'] }`. */
export type AccionesPorRecurso = Readonly<Record<string, readonly string[]>>;

/**
 * Clasificación de los permisos de escritura de un módulo para soporte (el superacceso). Lo que termina en `.ver` o
 * `.exportar` es consulta y no se lista; lo que no está en ninguna lista se le niega.
 */
export interface PermisosDeSoporte {
  /** Deja lista la cuenta: catálogos, accesos, saldos iniciales. Soporte puede usarlo. */
  configura: AccionesPorRecurso;
  /** Registra, aprueba, autoriza o emite: solo un usuario de la empresa. */
  soloEmpresa: AccionesPorRecurso;
}

/** Dónde se puede fijar una variable de configuración. */
export type NivelConfiguracion = 'instalacion' | 'cuenta' | 'empresa';

/**
 * Variable de configuración de un módulo. El valor efectivo se resuelve de la
 * más específica a la más general: empresa → cuenta → instalación → predeterminado.
 */
export interface DefinicionConfiguracion<T = unknown> extends RequisitoDeModulos, EnPreparacion {
  /** Clave con forma `<modulo>.<grupo>.<nombre>`, p. ej. `ganado.identificacion.formato_arete`. */
  clave: string;
  descripcion: string;
  esquema: ZodType<T>;
  predeterminado: T;
  niveles: readonly NivelConfiguracion[];
  /** Nombre en pantalla de cada opción del esquema (por valor); lo llena `conEtiquetas` en el `modulo.ts`. */
  etiquetas?: Readonly<Record<string, string>>;
  /** Se envía al navegador con la sesión (no usar para secretos). */
  publica?: boolean;
  /**
   * Cambiarla es una decisión que debe dejar rastro (apaga un control, cambia un cálculo legal): el cambio exige
   * un motivo y el core lo registra en la auditoría, con el valor de antes y el de después, en la misma transacción.
   */
  auditada?: boolean;
  /**
   * Sin valor (el predeterminado es `null`), un cálculo del módulo no puede operar: la guía de soporte «Alta de un
   * cliente» avisa a cada empresa activa que todavía no la tiene definida. Solo avisa, no bloquea: el cálculo se
   * protege en su propio módulo. Exige `predeterminado: null`.
   */
  requeridaParaOperar?: boolean;
  /**
   * Lo que el módulo hace cuando alguien cambia o restablece la variable, dentro de la misma transacción del cambio y
   * con la empresa activa (solo las `auditada`, que son las que abren esa transacción). Falla = el cambio no se guarda.
   */
  alCambiar?: (cambio: CambioDeVariable) => Promise<void>;
}

/**
 * El cambio de una variable de configuración: el valor que regía para la empresa antes y el que rige después (el
 * guardado, el heredado de otro nivel o el predeterminado).
 */
export interface CambioDeVariable {
  nivel: NivelConfiguracion;
  valorAnterior: unknown;
  valorNuevo: unknown;
}

/** Un estado de la instalación entera (no de una cuenta) que la guía de alta de soporte muestra como sí o no. */
export interface EstadoDeLaInstalacion {
  /** `<modulo>.<nombre>`, p. ej. `planilla.cifras_vigentes`. */
  clave: string;
  descripcion: string;
  /** `pendiente` suma a «Faltan N datos»; `informativo` solo se muestra (un estado completo, como operar en quetzales). */
  tipo: 'pendiente' | 'informativo';
  lista: boolean;
}

/**
 * Recurso de auditoría (`<modulo>.<recurso>`) cuyas entradas guardan datos sensibles (salarios, cuentas bancarias).
 * Todo lector de `core.auditoria` entrega `anterior` solo a quien tiene el permiso indicado.
 */
export interface DefinicionRecursoSensible {
  /** Recurso tal como se audita, p. ej. `planilla.trabajadores`. */
  recurso: string;
  /** Permiso del mismo módulo sin el cual el contenido de la entrada no se muestra. */
  permisoParaVer: string;
  /**
   * Si es `true`, quien no tiene el permiso no ve ni siquiera que existen entradas del recurso: el lector las quita
   * (H2 de la revisión de `seguridad` de PL-EL: la sola existencia de la entrada revela el dato).
   */
  ocultarExistencia?: boolean;
  /**
   * Si es `true`, el permiso no basta: el contenido lleva cifras de toda la empresa y el lector solo lo muestra si
   * incluye el recurso en lo que el usuario ve por entero (PL-10d). Un lector que no lo diga, lo oculta.
   */
  exigeVerTodo?: boolean;
}

/**
 * Contrato que cumple cada módulo del sistema. El núcleo solo conoce esta
 * interfaz: con ella arma el catálogo de permisos y de configuración, valida
 * dependencias y registra las rutas.
 */
export interface DefinicionModulo {
  clave: string;
  nombre: string;
  descripcion: string;
  /** Siempre activo en todas las cuentas; no se puede desactivar. */
  esencial?: boolean;
  /**
   * Aviso que Plataforma muestra al confirmar la desactivación del módulo en una cuenta (consecuencias de
   * dejarlo apagado). Sin aviso, se desactiva sin confirmar.
   */
  avisoAlDesactivar?: string;
  /** Claves de los módulos que deben estar activos para usar este. */
  dependeDe?: readonly string[];
  /**
   * Módulos a cuyas tablas apunta o que lee, y que pueden estar inactivos. Quien lo declara debe
   * comportarse bien si no lo están: leer es seguro (la tabla existe y RLS la limita); enviarle
   * una orden lanza `ModuloNoDisponible`. Cuenta para el orden del migrador y para la prueba de
   * llaves entre esquemas, no para activar ni desactivar.
   */
  usaTablasDe?: readonly string[];
  /**
   * Impedimentos por datos para desactivar un módulo: **otro** que este usa de forma opcional (`usaTablasDe`) o este
   * mismo. La clave es el módulo que se quiere desactivar y la función recibe la cuenta y devuelve el motivo si alguna
   * empresa de ella todavía lo necesita, o `null`. Se consulta a todos los módulos instalados, estén o no activos, y no
   * puede leer filas de otras empresas: va por una función `security definer` que devuelva un conteo.
   */
  impedimentosAlDesactivar?: Readonly<Record<string, (cuentaId: string) => Promise<string | null>>>;
  /**
   * Como `impedimentosAlDesactivar`, pero no impide: devuelve lo que conviene saber antes de apagar esta cuenta, que se
   * suma a `avisoAlDesactivar`.
   */
  avisosAlDesactivar?: Readonly<Record<string, (cuentaId: string) => Promise<string | null>>>;
  permisos: readonly DefinicionPermiso[];
  /** Qué puede escribir soporte (`core/compartido/http/guardias.ts`). */
  permisosDeSoporte?: PermisosDeSoporte;
  recursosConAlcance?: readonly DefinicionRecursoConAlcance[];
  /** Recursos auditados con datos sensibles (ver `DefinicionRecursoSensible`). */
  recursosSensibles?: readonly DefinicionRecursoSensible[];
  configuracion?: readonly DefinicionConfiguracion[];
  rutas?: FastifyPluginAsync;
  /**
   * Valores de solo lectura que el módulo suma a los públicos de configuración de la sesión (por ejemplo, las
   * funciones que la empresa tiene encendidas). Corre **dentro de una unidad de trabajo** con la empresa activa ya
   * validada, así que lee con la seguridad por filas de esa empresa y nunca ve la de otra. Solo se llama si el
   * módulo está activo en la cuenta.
   */
  valoresDeSesion?(contexto: ContextoEmpresa): Promise<Record<string, unknown>>;
  /**
   * Pasos de la guía «Primeros pasos» de Inicio que este módulo aporta; el servidor solo dice si cada uno está hecho
   * (`GET /api/puesta-en-marcha`). Solo se calculan si el módulo está activo en la cuenta y el usuario tiene todos los
   * permisos del paso. El registro valida al arrancar las claves, los permisos y que haya un `.ver`.
   */
  puestaEnMarcha?: readonly DefinicionPasoDePuestaEnMarcha[];
  /**
   * Estados de la instalación (datos que soporte carga una vez para todas las cuentas, como las cifras de ley) que la
   * guía «Alta de un cliente» muestra cuando la cuenta tiene el módulo activo. Solo lee tablas de la instalación,
   * nunca filas de una cuenta ni de una empresa (corre dentro de la transacción de superacceso), y devuelve solo sí o no.
   */
  estadoDeLaInstalacion?(): Promise<readonly EstadoDeLaInstalacion[]>;
}

/** Ayuda a declarar una variable conservando el tipo de su valor. */
export function definirConfiguracion<T>(definicion: DefinicionConfiguracion<T>): DefinicionConfiguracion {
  return definicion as DefinicionConfiguracion;
}
