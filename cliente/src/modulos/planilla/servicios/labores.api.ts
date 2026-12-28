import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type * as tipos from './labores.tipos';

const RUTA = '/planilla/labores';
const PRECIOS = '/planilla/precios-de-labor';

export class ApiLabores {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<tipos.Labor[]>(RUTA);
  }

  /** Qué labores de Cultivos están libres o enlazadas, y si toca preguntar en qué se trabaja. */
  enlaces() {
    return this.http.obtener<tipos.EnlacesDeLabores>(`${RUTA}/en-cultivos`);
  }

  obtener(laborId: string) {
    return this.http.obtener<tipos.Labor>(`${RUTA}/${laborId}`);
  }

  crear(datos: tipos.DatosDeLabor) {
    return this.http.crear<tipos.Labor>(RUTA, datos);
  }

  actualizar(laborId: string, datos: tipos.DatosDeLabor) {
    return this.http.reemplazar<tipos.Labor>(`${RUTA}/${laborId}`, datos);
  }

  cambiarEstado(laborId: string, activo: boolean) {
    return this.http.crear<tipos.Labor>(`${RUTA}/${laborId}/${activo ? 'reactivar' : 'inactivar'}`, {});
  }

  eliminar(laborId: string) {
    return this.http.eliminar(`${RUTA}/${laborId}`);
  }

  /** Crea las labores que falten a partir de los tipos de labor de Cultivos, sin precio. */
  traerDeCultivos() {
    return this.http.crear<{ creadas: number; enlazadas: number; conDestino: number; saltadas: string[] }>(
      `${RUTA}/traer-de-cultivos`,
      {},
    );
  }

  crearForma(laborId: string, datos: tipos.DatosDeForma) {
    return this.http.crear<tipos.Labor>(`${RUTA}/${laborId}/formas`, datos);
  }

  actualizarForma(laborId: string, formaId: string, datos: tipos.DatosDeForma) {
    return this.http.reemplazar<tipos.Labor>(`${RUTA}/${laborId}/formas/${formaId}`, datos);
  }

  cambiarEstadoDeForma(laborId: string, formaId: string, activo: boolean) {
    const accion = activo ? 'reactivar' : 'inactivar';
    return this.http.crear<tipos.Labor>(`${RUTA}/${laborId}/formas/${formaId}/${accion}`, {});
  }

  eliminarForma(laborId: string, formaId: string) {
    return this.http.eliminar(`${RUTA}/${laborId}/formas/${formaId}`);
  }

  /** El historial de una forma, también lo anulado (pide `precios-de-labor.ver`). */
  precios(formaDeLaborId: string) {
    return this.http.obtener<tipos.PrecioDeLabor[]>(PRECIOS, { formaDeLaborId });
  }

  preciosQueNoAlcanzan() {
    return this.http.obtener<tipos.PrecioQueNoAlcanza[]>(`${PRECIOS}/que-no-alcanzan`);
  }

  ponerPrecio(datos: tipos.DatosDePrecio) {
    return this.http.crear<tipos.PrecioPuesto>(PRECIOS, datos);
  }

  anularPrecio(precioId: string, motivo: string) {
    return this.http.crear<unknown>(`${PRECIOS}/${precioId}/anular`, { motivo });
  }

  /** Las fincas, para ponerles precio propio (pide `empresas.localidades.ver`). */
  localidades() {
    return this.http.obtener<{ id: string; nombre: string; activo: boolean }[]>('/empresas/localidades');
  }
}

export const apiLabores = new ApiLabores(clienteHttp);
