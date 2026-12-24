import type { FastifyRequest } from 'fastify';
import { obtenerRegistroModulos } from '../../modulos-sistema/registro-global.js';
import { SuperaccesoNoOpera } from '../aplicacion/errores.js';
import { Guardia } from './guardia.js';
import { peticionDeSoporte, rastroDeSoporte } from './peticion-de-soporte.js';

/**
 * Cómo trata soporte una ruta, cuando su permiso no basta para decidirlo: `consulta` (un POST que solo calcula),
 * `configura` (deja lista la cuenta) o `nunca` (se le niega en todos los métodos, también GET).
 */
export type MarcaDeSoporte = 'consulta' | 'configura' | 'nunca';

/** Lo que la regla de soporte necesita saber de la ruta. */
interface RutaDeSoporte {
  permiso?: string | undefined;
  soporte?: MarcaDeSoporte | undefined;
}

/** Los permisos que ya declararon las guardias marcadas de la misma petición: otra guardia no los quita. */
const declaradosPorMarca = new WeakMap<FastifyRequest, Set<string>>();

const esLectura = (metodo: string) => metodo === 'GET' || metodo === 'HEAD';

/**
 * Soporte consulta y configura, pero no registra ni autoriza (SOP-1): en toda escritura **niega por omisión** y, si la
 * deja pasar, le quita de la petición los permisos que son solo de la empresa, para que un caso de uso que los lea
 * (autorizar lo propio, aprobar) los vea ausentes. Cada rechazo queda en la bitácora (SOP-1b).
 */
export class GuardiaDeSoporte extends Guardia {
  constructor(private readonly opciones: RutaDeSoporte) {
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
