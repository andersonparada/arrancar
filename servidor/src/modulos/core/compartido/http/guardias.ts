import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import { obtenerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import type { ValidadorDeSesion } from '../aplicacion/contexto-de-sesion.js';
import { AccesoDenegado, NoAutenticado, SuperaccesoNoOpera } from '../aplicacion/errores.js';
import { FaltaLaEmpresaActiva } from './contexto-de-la-solicitud.js';
import { escribirCookieSesion, leerCookieSesion } from './cookie-de-sesion.js';
import { peticionDeSoporte, rastroDeSoporte } from './peticion-de-soporte.js';

let validadorDeSesion: ValidadorDeSesion | null = null;

/** Identidad lo entrega al armarse; así el núcleo no depende de cómo se guardan las sesiones. */
export function usarValidadorDeSesion(validador: ValidadorDeSesion): void {
  validadorDeSesion = validador;
}

/**
 * Eslabón de la cadena de verificación de una petición (patrón Chain of Responsibility).
 * Cada guardia valida una sola condición y, si se cumple, pasa al siguiente eslabón;
 * si no, corta la cadena lanzando un error.
 */
export abstract class Guardia {
  private siguiente: Guardia | null = null;

  /** Enlaza el siguiente eslabón y lo devuelve para poder encadenar llamadas. */
  enlazar(siguiente: Guardia): Guardia {
    this.siguiente = siguiente;
    return siguiente;
  }

  async manejar(solicitud: FastifyRequest, respuesta: FastifyReply): Promise<void> {
    await this.verificar(solicitud, respuesta);
    await this.siguiente?.manejar(solicitud, respuesta);
  }

  protected abstract verificar(solicitud: FastifyRequest, respuesta: FastifyReply): Promise<void>;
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
  constructor(private readonly permiso: string) {
    super();
  }

  protected async verificar(solicitud: FastifyRequest): Promise<void> {
    if (!solicitud.contexto?.permisos.has(this.permiso)) throw new AccesoDenegado();
  }
}

/**
 * Cómo trata soporte una ruta, cuando su permiso no basta para decidirlo: `consulta` (un POST que solo calcula),
 * `configura` (deja lista la cuenta) o `nunca` (se le niega en todos los métodos, también GET).
 */
export type MarcaDeSoporte = 'consulta' | 'configura' | 'nunca';

/** Los permisos que ya declararon las guardias marcadas de la misma petición: otra guardia no los quita. */
const declaradosPorMarca = new WeakMap<FastifyRequest, Set<string>>();

const esLectura = (metodo: string) => metodo === 'GET' || metodo === 'HEAD';

/**
 * Soporte consulta y configura, pero no registra ni autoriza (SOP-1): en toda escritura **niega por omisión** y, si la
 * deja pasar, le quita de la petición los permisos que son solo de la empresa, para que un caso de uso que los lea
 * (autorizar lo propio, aprobar) los vea ausentes. Cada rechazo queda en la bitácora (SOP-1b).
 */
export class GuardiaDeSoporte extends Guardia {
  constructor(private readonly opciones: Pick<OpcionesProteccion, 'permiso' | 'soporte'>) {
    super();
  }

  protected async verificar(solicitud: FastifyRequest): Promise<void> {
    const contexto = solicitud.contexto;
    if (!contexto?.usuario.esSuperacceso) return;
    if (this.opciones.soporte === 'nunca') await this.rechazar(solicitud);
    if (esLectura(solicitud.method)) return;
    if (!this.pasa()) await this.rechazar(solicitud);
    solicitud.contexto = { ...contexto, permisos: this.recortar(solicitud, contexto.permisos) };
  }

  private async rechazar(solicitud: FastifyRequest): Promise<never> {
    const { permiso } = this.opciones;
    await rastroDeSoporte().rechazo(peticionDeSoporte(solicitud, permiso ? [permiso] : []));
    throw new SuperaccesoNoOpera();
  }

  private pasa(): boolean {
    const { permiso, soporte } = this.opciones;
    if (soporte) return true;
    return permiso !== undefined && obtenerRegistroModulos().soportePuede(permiso);
  }

  private recortar(solicitud: FastifyRequest, permisos: ReadonlySet<string>): Set<string> {
    const declarados = declaradosPorMarca.get(solicitud) ?? new Set<string>();
    const { permiso, soporte } = this.opciones;
    if (soporte && permiso) declaradosPorMarca.set(solicitud, declarados.add(permiso));
    const registro = obtenerRegistroModulos();
    return new Set([...permisos].filter((clave) => registro.soportePuede(clave) || declarados.has(clave)));
  }
}

export interface OpcionesProteccion {
  /** Exige una empresa activa en la sesión. Por defecto es `true`. */
  requiereEmpresa?: boolean;
  soloSuperacceso?: boolean;
  /** Permiso requerido; el módulo se deduce del permiso. */
  permiso?: string;
  /**
   * Módulo que además debe estar activo, para la ruta de un módulo que pide el permiso de otro (por ejemplo, la
   * sección fiscal de Empresas, que es de Libro de compras pero se lee con `empresas.ver`).
   */
  modulo?: string;
  /** Excepción de la ruta a la regla de soporte (`GuardiaDeSoporte`). */
  soporte?: MarcaDeSoporte;
}

const opcionesDeCadaGuardia = new WeakMap<object, OpcionesProteccion>();

/** Las opciones con que se armó un `preHandler` de `proteger`; la usa la prueba que recorre las rutas. */
export const proteccionDe = (manejador: object): OpcionesProteccion | undefined => opcionesDeCadaGuardia.get(manejador);

/**
 * Arma la cadena de guardias de una ruta: autenticación → superacceso → empresa → módulo → soporte → permiso.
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
  if (opciones.soloSuperacceso) guardias.push(new GuardiaSuperacceso());
  if (opciones.requiereEmpresa ?? !opciones.soloSuperacceso) guardias.push(new GuardiaEmpresaActiva());
  if (opciones.modulo) guardias.push(new GuardiaModulo(opciones.modulo));
  guardias.push(...guardiasDeAcceso(opciones));
  return guardias;
}

/** El módulo del permiso, la regla de soporte y el permiso, en ese orden. */
function guardiasDeAcceso({ permiso, modulo, soporte, soloSuperacceso }: OpcionesProteccion): Guardia[] {
  const delPermiso = permiso ? moduloDe(permiso) : undefined;
  const guardias: Guardia[] = delPermiso ? [new GuardiaModulo(delPermiso)] : [];
  if (!soloSuperacceso && (delPermiso ?? modulo)) guardias.push(new GuardiaDeSoporte({ permiso, soporte }));
  if (permiso) guardias.push(new GuardiaPermiso(permiso));
  return guardias;
}

/** Un permiso exige, además, que su módulo esté activo en la cuenta. */
function moduloDe(permiso: string): string {
  const modulo = obtenerRegistroModulos().moduloDelPermiso(permiso);
  if (!modulo) throw new Error(`El permiso "${permiso}" no está declarado por ningún módulo.`);
  return modulo;
}
