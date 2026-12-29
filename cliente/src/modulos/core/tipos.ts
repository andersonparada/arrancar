import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { RequisitoDeModulos } from './acceso/requisito-de-modulos';
import type { ClaveDeGlosario } from './ayuda/glosario';

/** Dónde va cada opción dentro de su módulo, siempre en este orden. */
export type SeccionMenu = 'operacion' | 'administracion' | 'reportes';

/** Opción del menú lateral. Solo se muestra si el usuario tiene `permiso` y se cumplen sus módulos. */
export interface EntradaMenu extends RequisitoDeModulos {
  titulo: string;
  ruta: string;
  icono: Component;
  seccion: SeccionMenu;
  permiso?: string;
  /** Otros permisos que también hacen falta (todos): la entrada se oculta si falta alguno. */
  ademasPermisos?: string[];
  /** Basta con uno de estos permisos (además de los anteriores): la entrada se oculta si no tiene ninguno. */
  algunPermiso?: string[];
  /** Claves de configuración booleanas (p. ej. `cuentas-por-cobrar.funciones.caja`): solo se muestra con todas encendidas. */
  requiereFuncion?: string | readonly string[];
  /** Una condición propia de la pantalla que no es «un módulo»: por ejemplo, que quede alguna forma de hacerla. */
  disponible?: (filtro: {
    moduloActivo: (clave: string) => boolean;
    puede: (permiso: string) => boolean;
    config?: <T>(clave: string, predeterminado: T) => T;
  }) => boolean;
  /**
   * Pantalla principal de su módulo para «Lo de todos los días» de Inicio. El número es la ronda: entran primero todas
   * las de marca 1, luego las de 2 y luego las de 3. De cada módulo salen a lo sumo dos.
   */
  destacada?:
    | number
    | ((filtro: {
        moduloActivo: (clave: string) => boolean;
        funcionEncendida?: (clave: string) => boolean;
      }) => number | false);
}

/** Grupo plegable del menú; normalmente uno por módulo, con el nombre que ve el usuario. */
export interface GrupoMenu {
  clave: string;
  titulo: string;
  icono: Component;
  /** Solo para soporte; no depende de los módulos contratados. */
  soloSuperacceso?: boolean;
  /**
   * Turno del módulo en las tarjetas de Inicio (menor primero). Menor de 9000 es trabajo diario; los demás, y los que
   * no lo declaran, solo llenan los lugares que sobren.
   */
  ordenEnInicio?: number;
  entradas: EntradaMenu[];
}

/**
 * El formulario o la ficha que recibe la sección: el de una empresa, un cliente o un proveedor, o la ficha de un pago de
 * prestación (aguinaldo o Bono 14) ya aprobado.
 */
export type DondeSeAporta = 'empresa' | 'cliente' | 'proveedor' | 'prestacion-aprobada';

/**
 * Sección que un módulo aporta al formulario de Empresas, de Clientes o de Proveedores (y a la ficha del cliente o del proveedor). Solo se
 * muestra si el módulo está activo. Su valor viaja en `secciones[<clave del módulo>]` del cuerpo del formulario y
 * el servidor lo guarda con el formulario, todo o nada.
 *
 * El componente del formulario recibe `registroId` (`null` si el registro es nuevo) y `errores` (por campo, sin
 * prefijo) y lleva su valor en `v-model`: empieza en `undefined` y la propia sección lo llena (con lo guardado o
 * con sus valores por omisión). Un valor `undefined` no se envía. El de la ficha solo recibe `registroId`.
 */
export interface SeccionAportada {
  en: DondeSeAporta;
  titulo: string;
  /** Menor primero; entre módulos con el mismo número, el orden del índice de módulos. */
  orden: number;
  /** Sin él, la sección solo sale en la ficha. */
  formulario?: () => Promise<{ default: Component }>;
  /** En la ficha, la sección solo sale a quien tiene este permiso. */
  permiso?: string;
  ficha?: () => Promise<{ default: Component }>;
}

/** Aviso general que aporta un módulo; el componente decide si hay algo que decir. */
export interface AvisoGeneral {
  permiso: string;
  componente: () => Promise<{ default: Component }>;
}

/**
 * Contrato de un módulo del frontend. Su `clave` coincide con la del módulo del
 * servidor: si el módulo no está activo en la cuenta, sus menús no se muestran.
 */
export interface DefinicionModuloCliente {
  clave: string;
  rutas: RouteRecordRaw[];
  menu: GrupoMenu[];
  /** Secciones que aporta a formularios y fichas de otros módulos. */
  secciones?: SeccionAportada[];
  /**
   * Editores propios para variables de configuración del módulo (por clave completa), cuando un texto o un número no
   * bastan (por ejemplo, elegir una cuenta contable). El componente recibe `variable` y `nivel` y lleva el valor en `v-model`.
   */
  editoresDeConfiguracion?: Record<string, () => Promise<{ default: Component }>>;
  /** Cómo se lee («Valor actual», «Heredado») el valor de una variable con editor propio que es objeto o lista. */
  formatosDeConfiguracion?: Record<string, (valor: unknown) => string>;
  /** Lo que se advierte junto a una variable según el valor que rige o que se está eligiendo; `null` si no hay nada. */
  avisosDeConfiguracion?: Record<string, (valor: unknown) => string | null>;
  /** Avisos que se ven sobre cualquier pantalla a quien tiene `permiso`, con el módulo activo. */
  avisosGenerales?: AvisoGeneral[];
  /** Pasos que el módulo suma a la guía «Primeros pasos» de Inicio. */
  primerosPasos?: PasoDeGuia[];
}

/** Ruta de la propia app: empieza con `/` y no con `//` (nunca un destino externo). Se valida con `esRutaInterna`. */
export type RutaInterna = string;

/** Algo que hace falta antes de usar una pantalla; el enlace solo se ofrece si el usuario puede abrir su destino. */
export interface RequisitoDeAyuda {
  texto: string;
  ruta?: RutaInterna;
  /** Nombre de la pantalla a la que lleva `ruta` («Roles»); el enlace dice «Ir a Roles». */
  destino?: string;
  /** Permiso que hace falta para abrir `ruta`. */
  permiso?: string;
  /** Módulo que debe estar activo para abrir `ruta`. */
  modulo?: string;
  /** A quién pedirlo si el usuario no puede hacerlo él mismo. */
  quien?: 'cuenta' | 'soporte';
}

/** Ayuda de una pantalla (el botón «¿Cómo se usa?» del encabezado). Las secciones vacías no se muestran. */
export interface AyudaDePantalla {
  para: string;
  antes?: RequisitoDeAyuda[];
  pasos?: string[];
  /** Una pregunta que solo sirve con otro módulo lo pide como el menú (`requiereModulo`, `conAlgunModulo`). */
  preguntas?: ({ pregunta: string; respuesta: string } & RequisitoDeModulos)[];
  terminos?: ClaveDeGlosario[];
}

/** Grupo de la guía «Primeros pasos»; crece con cada módulo que suma el suyo. */
export type GrupoDeGuia = 'configurar-empresa';

/** Un paso de la guía «Primeros pasos». */
export interface PasoDeGuia extends RequisitoDeModulos {
  /** Nombre del paso en el cliente. */
  clave: string;
  /** Pasos del servidor: hecho si todos lo están, desconocido si alguno es `null`; sin claves es `informativo`. */
  clavesDelServidor?: string[];
  grupo: GrupoDeGuia;
  /** Centenas por módulo; menor primero. */
  orden: number;
  tipo: 'automatico' | 'si-aplica' | 'informativo' | 'aviso';
  titulo: string;
  porQue: string;
  /** Lleva a la pantalla del paso. `:empresaActiva` se cambia por el id de la empresa con la que trabaja el usuario. */
  ruta?: RutaInterna;
  /** Nombre de la pantalla a la que lleva `ruta` («Roles»); el enlace dice «Ir a Roles». */
  destino?: string;
  /** Permisos que hacen falta (todos) para abrir `ruta`: sin ellos el paso no se muestra. */
  permisos?: string[];
  /** No cuenta para el avance ni para dar por lista la guía (p. ej. Localidades). */
  opcional?: boolean;
  /** Un paso informativo que, además de su texto, dice qué módulos tiene la cuenta y cómo llegar a soporte. */
  muestra?: 'modulos-y-soporte';
  /** Aviso fiscal fijo: sale en la franja de arriba, sin «Ocultar» ni plegado (los pasos `aviso` lo son siempre). */
  fijo?: boolean;
  /** El paso solo sale si este módulo NO está activo. */
  sinModulo?: string;
}

declare module 'vue-router' {
  interface RouteMeta {
    /** Ruta accesible sin sesión (p. ej. inicio de sesión). */
    publica?: boolean;
    /** Requiere haber elegido una empresa. Por defecto es `true`. */
    requiereEmpresa?: boolean;
    permiso?: string;
    /** Otros permisos que también se exigen (todos); si falta alguno, la ruta lleva a «sin permiso». */
    ademasPermisos?: string[];
    /** Basta con uno de estos permisos (además de los anteriores); si no tiene ninguno, la ruta lleva a «sin permiso». */
    algunPermiso?: string[];
    /** Módulos que deben estar activos (todos); si falta alguno, la ruta lleva a «sin permiso». */
    requiereModulo?: RequisitoDeModulos['requiereModulo'];
    /** Basta con que uno de estos módulos esté activo; si no hay ninguno, la ruta lleva a «sin permiso». */
    conAlgunModulo?: RequisitoDeModulos['conAlgunModulo'];
    /** Clave de configuración booleana que debe estar encendida (función de la empresa); si no, lleva a «sin permiso». */
    requiereFuncion?: string;
    soloSuperacceso?: boolean;
    titulo?: string;
  }
}

/** Un dato de un registro tal como se muestra en su tarjeta: "Peso: 12.50". */
export interface DetalleDeRegistro {
  etiqueta: string;
  valor: string;
  /** Un texto largo (una explicación): ocupa todo el ancho y se lee completo, sin cortarse con «…». */
  largo?: boolean;
  /** Qué significa el dato, en una línea corta debajo del valor. */
  ayuda?: string;
}
