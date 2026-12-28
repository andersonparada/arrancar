import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type {
  DatosDeAfiliacion,
  DatosDeAlta,
  DatosDeAltaRapida,
  DatosDeCondicion,
  DatosDeTerminacion,
  DatosDeTerminacionEnLote,
  DatosDeTrabajador,
  DatosParaCompletar,
  ResultadoDeTerminacionEnLote,
  TrabajadorDeAltaRapida,
} from './trabajadores-escritura.tipos';
import type { DatosDeRelacion, FichaDeTrabajador, PapelesDelContrato, Trabajador } from './trabajadores.tipos';

export type * from './trabajadores-escritura.tipos';
export type * from './trabajadores.tipos';

const RUTA = '/planilla/trabajadores';

export interface DatosDeCorreccionDeInicio {
  fechaDeInicio: string;
  motivo: string;
  confirmaQueQuitaTiempo: boolean;
}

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

  /** Quienes tenían relación laboral ese día. */
  listarEnFecha(enFecha: string) {
    return this.http.obtener<Trabajador[]>(RUTA, { enFecha });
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

  terminar(id: string, datos: DatosDeTerminacion) {
    return this.http.crear<FichaDeTrabajador>(`${RUTA}/${id}/terminar`, datos);
  }

  /** Termina de una vez la relación de varias personas (todo o nada). */
  terminarEnLote(datos: DatosDeTerminacionEnLote) {
    return this.http.crear<ResultadoDeTerminacionEnLote>(`${RUTA}/terminar-en-lote`, datos);
  }

  /**
   * El certificado de trabajo (CT art. 87) de una relación terminada, en PDF. Lo que el trabajador pida que conste
   * (eficiencia, conducta y causa) va en la consulta; el servidor deja constancia de cada impresión.
   */
  certificadoDeTrabajo(relacionId: string, pedido: { eficiencia?: string; conducta?: string; causa?: boolean }) {
    return this.http.descargar(`/planilla/relaciones/${relacionId}/certificado-de-trabajo.pdf`, pedido);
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

  /** Corrige desde cuándo corre la antigüedad; el motivo (de 10 letras en adelante) queda en la auditoría. */
  corregirAntiguedad(id: string, relacionId: string, datos: { antiguedadDesde: string; motivo: string }) {
    return this.http.reemplazar<FichaDeTrabajador>(`${RUTA}/${id}/relaciones/${relacionId}/antiguedad`, datos);
  }

  /** Corrige una fecha de ingreso mal escrita; la respuesta dice lo que conviene hacer después. */
  corregirInicio(id: string, relacionId: string, datos: DatosDeCorreccionDeInicio) {
    return this.http.reemplazar<FichaDeTrabajador & { advertencias: { codigo: string; detalle: string }[] }>(
      `${RUTA}/${id}/relaciones/${relacionId}/fecha-de-inicio`,
      datos,
    );
  }

  /** Anota el envío del contrato escrito a la DGT o la constancia del contrato verbal (art. 27); lo no enviado queda vacío. */
  registrarPapeles(id: string, relacionId: string, datos: PapelesDelContrato) {
    return this.http.reemplazar<FichaDeTrabajador>(`${RUTA}/${id}/relaciones/${relacionId}/papeles`, datos);
  }

  /** Anota cuándo se envió a la DGT la modificación que trae una condición; sirve también si ya tiene recibos. */
  registrarEnvioDeCondicion(condicionId: string, fechaDeEnvioADgt: string | null) {
    return this.http.reemplazar<FichaDeTrabajador>(`/planilla/condiciones/${condicionId}/envio-a-dgt`, {
      fechaDeEnvioADgt,
    });
  }

  eliminarCondicion(condicionId: string) {
    return this.http.eliminar(`/planilla/condiciones/${condicionId}`);
  }
}

export const apiTrabajadores = new ApiTrabajadores(clienteHttp);
