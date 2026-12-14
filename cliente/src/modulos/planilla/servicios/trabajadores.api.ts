import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type {
  DatosDeAfiliacion,
  DatosDeAlta,
  DatosDeAltaRapida,
  DatosDeCondicion,
  DatosDeTrabajador,
  DatosParaCompletar,
  TrabajadorDeAltaRapida,
} from './trabajadores-escritura.tipos';
import type { CausaDeFin, DatosDeRelacion, FichaDeTrabajador, Trabajador } from './trabajadores.tipos';

export type * from './trabajadores-escritura.tipos';
export type * from './trabajadores.tipos';

const RUTA = '/planilla/trabajadores';

export class ApiTrabajadores {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  /** Con `soloIncompletos` trae solo a quienes tienen datos por completar. */
  listar(soloIncompletos = false) {
    return this.http.obtener<Trabajador[]>(RUTA, soloIncompletos ? { datosIncompletos: 'true' } : {});
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeTrabajador>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDeAlta) {
    return this.http.crear<FichaDeTrabajador>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeTrabajador) {
    return this.http.reemplazar<FichaDeTrabajador>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  altaRapida(datos: DatosDeAltaRapida) {
    return this.http.crear<TrabajadorDeAltaRapida[]>(`${RUTA}/alta-rapida`, datos);
  }

  completar(id: string, datos: DatosParaCompletar) {
    return this.http.reemplazar<FichaDeTrabajador>(`${RUTA}/${id}/completar`, datos);
  }

  cambiarAfiliacion(id: string, datos: DatosDeAfiliacion) {
    return this.http.reemplazar<FichaDeTrabajador>(`${RUTA}/${id}/afiliacion`, datos);
  }

  terminar(id: string, datos: { fechaDeFin: string; causaDeFin: CausaDeFin }) {
    return this.http.crear<FichaDeTrabajador>(`${RUTA}/${id}/terminar`, datos);
  }

  anularTerminacion(id: string) {
    return this.http.crear<FichaDeTrabajador>(`${RUTA}/${id}/anular-terminacion`, {});
  }

  reingresar(id: string, datos: { relacion: DatosDeRelacion; condicion: DatosDeCondicion }) {
    return this.http.crear<FichaDeTrabajador>(`${RUTA}/${id}/relaciones`, datos);
  }

  crearCondicion(id: string, datos: DatosDeCondicion & { vigenteDesde: string }) {
    return this.http.crear<FichaDeTrabajador>(`${RUTA}/${id}/condiciones`, datos);
  }

  corregirCondicion(condicionId: string, datos: DatosDeCondicion) {
    return this.http.reemplazar<FichaDeTrabajador>(`/planilla/condiciones/${condicionId}`, datos);
  }

  eliminarCondicion(condicionId: string) {
    return this.http.eliminar(`/planilla/condiciones/${condicionId}`);
  }
}

export const apiTrabajadores = new ApiTrabajadores(clienteHttp);
