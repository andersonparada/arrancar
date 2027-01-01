import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import { obtenerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import { contrasenaPendiente, type ValidadorDeSesion } from '../aplicacion/contexto-de-sesion.js';
import { AccesoDenegado, DebeCambiarLaContrasena, NoAutenticado } from '../aplicacion/errores.js';
import { FaltaLaEmpresaActiva } from './contexto-de-la-solicitud.js';
import { escribirCookieSesion, leerCookieSesion } from './cookie-de-sesion.js';
import { Guardia } from './guardia.js';
import { GuardiaDeSoporte, type MarcaDeSoporte } from './guardia-de-soporte.js';

export { Guardia, GuardiaDeSoporte, type MarcaDeSoporte };

let validadorDeSesion: ValidadorDeSesion | null = null;

/** Identidad lo entrega al armarse; así el núcleo no depende de cómo se guardan las sesiones. */
export function usarValidadorDeSesion(validador: ValidadorDeSesion): void {
  validadorDeSesion = validador;
}

/** Valida la cookie de sesión y deja el contexto del usuario en la petición. */
export class GuardiaAutenticacion extends Guardia {
  protected async verificar(solicitud: FastifyRequest, respuesta: FastifyReply): Promise<void> {
    if (!validadorDeSesion) throw new Error('Falta el validador de sesión: identidad no se armó.');
    const token = leerCookieSesion(solicitud);
    const sesion = token ? await validadorDeSesion.validar(token) : null;
    if (!token || !sesion) throw new NoAutenticado();

    if (sesion.renovadaHasta) escribirCookieSesion(respuesta, token, sesion.renovadaHasta);
    solicitud.tokenSesion = token;
    solicitud.contexto = sesion.contexto;
  }
}

/** Con una contraseña que le puso otro, solo puede ver su sesión y cambiarla (SOP-1c). */
export class GuardiaContrasenaPropia extends Guardia {
  protected async verificar(solicitud: FastifyRequest): Promise<void> {
    const { contexto } = solicitud;
    if (contexto && contrasenaPendiente(contexto)) throw new DebeCambiarLaContrasena();
  }
}

export class GuardiaSuperacceso extends Guardia {
  protected async verificar(solicitud: FastifyRequest): Promise<void> {
    if (!solicitud.contexto?.usuario.esSuperacceso) {
      throw new AccesoDenegado('Solo el equipo de soporte puede hacer esto.');
    }
  }
}

export class GuardiaEmpresaActiva extends Guardia {
  protected async verificar(solicitud: FastifyRequest): Promise<void> {
    if (!solicitud.contexto?.empresa) throw new FaltaLaEmpresaActiva();
  }
}

export class GuardiaModulo extends Guardia {
  constructor(private readonly clave: string) {
    super();
  }

  protected async verificar(solicitud: FastifyRequest): Promise<void> {
    if (!solicitud.contexto?.modulosActivos.has(this.clave)) {
      const nombre = obtenerRegistroModulos().obtener(this.clave)?.nombre ?? this.clave;
      throw new AccesoDenegado(`El módulo ${nombre} no está activo para esta cuenta.`);
    }
  }
}

export class GuardiaPermiso extends Guardia {
  constructor(
    private readonly permiso: string,
    private readonly mensaje?: string,
  ) {
    super();
  }

  protected async verificar(solicitud: FastifyRequest): Promise<void> {
    if (!solicitud.contexto?.permisos.has(this.permiso)) throw new AccesoDenegado(this.mensaje);
  }
}

export interface OpcionesProteccion {
  /** Exige una empresa activa en la sesión. Por defecto es `true`. */
  requiereEmpresa?: boolean;
  soloSuperacceso?: boolean;
  /** Permiso requerido; el módulo se deduce del permiso. */
  permiso?: string;
  /**
   * Un segundo permiso del mismo módulo, para la ruta cuya respuesta muestra lo que ese otro protege (por ejemplo,
   * copiar un presupuesto, que además pide verlo), con lo que se le dice a quien no lo tiene.
   */
  ademas?: { permiso: string; mensaje: string };
  /**
   * Módulo que además debe estar activo, para la ruta de un módulo que pide el permiso de otro (por ejemplo, la
   * sección fiscal de Empresas, que es de Libro de compras pero se lee con `empresas.ver`).
   */
  modulo?: string;
  /** La ruta sirve a quien todavía debe cambiar su contraseña (la sesión y el cambio mismo). */
  conContrasenaPendiente?: boolean;
  /** Excepción de la ruta a la regla de soporte (`GuardiaDeSoporte`). */
  soporte?: MarcaDeSoporte;
}

const opcionesDeCadaGuardia = new WeakMap<object, OpcionesProteccion>();

/** Las opciones con que se armó un `preHandler` de `proteger`; la usa la prueba que recorre las rutas. */
export const proteccionDe = (manejador: object): OpcionesProteccion | undefined => opcionesDeCadaGuardia.get(manejador);

/**
 * Arma la cadena de guardias de una ruta: autenticación → contraseña propia → superacceso → empresa → módulo → soporte → permiso.
 * @example { preHandler: proteger({ permiso: 'usuarios.crear' }) }
 */
export function proteger(opciones: OpcionesProteccion = {}): preHandlerAsyncHookHandler {
  const [primera, ...siguientes] = guardiasEnOrden(opciones);
  siguientes.reduce((anterior, guardia) => anterior.enlazar(guardia), primera);
  const manejador: preHandlerAsyncHookHandler = async (solicitud, respuesta) => primera.manejar(solicitud, respuesta);
  opcionesDeCadaGuardia.set(manejador, opciones);
  return manejador;
}

function guardiasEnOrden(opciones: OpcionesProteccion): [Guardia, ...Guardia[]] {
  const guardias: [Guardia, ...Guardia[]] = [new GuardiaAutenticacion()];
  if (!opciones.conContrasenaPendiente) guardias.push(new GuardiaContrasenaPropia());
  if (opciones.soloSuperacceso) guardias.push(new GuardiaSuperacceso());
  if (opciones.requiereEmpresa ?? !opciones.soloSuperacceso) guardias.push(new GuardiaEmpresaActiva());
  if (opciones.modulo) guardias.push(new GuardiaModulo(opciones.modulo));
  guardias.push(...guardiasDeAcceso(opciones));
  return guardias;
}

/** El módulo del permiso, la regla de soporte y el permiso, en ese orden. */
function guardiasDeAcceso({ permiso, ademas, modulo, soporte, soloSuperacceso }: OpcionesProteccion): Guardia[] {
  const delPermiso = permiso ? moduloDe(permiso) : undefined;
  const guardias: Guardia[] = delPermiso ? [new GuardiaModulo(delPermiso)] : [];
  if (!soloSuperacceso && (delPermiso ?? modulo)) guardias.push(new GuardiaDeSoporte({ permiso, soporte }));
  if (permiso) guardias.push(new GuardiaPermiso(permiso));
  if (ademas) guardias.push(new GuardiaPermiso(ademas.permiso, ademas.mensaje));
  return guardias;
}

/** Un permiso exige, además, que su módulo esté activo en la cuenta. */
function moduloDe(permiso: string): string {
  const modulo = obtenerRegistroModulos().moduloDelPermiso(permiso);
  if (!modulo) throw new Error(`El permiso "${permiso}" no está declarado por ningún módulo.`);
  return modulo;
}
