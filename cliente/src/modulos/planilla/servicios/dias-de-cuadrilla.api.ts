import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type * as tipos from './dias-de-cuadrilla.tipos';
import type { PersonaFueraDeLaFecha } from './jornadas.tipos';
import type { PersonaDeAltaRapida } from './trabajadores.api';

export type * from './dias-de-cuadrilla.tipos';

const RUTA = '/planilla/dias-de-cuadrilla';

/** El día de la cuadrilla: preparar la pantalla, guardar el día y lo que ayuda a armarlo. */
export class ApiDiasDeCuadrilla {
  constructor(private readonly http: ClienteHttp) {}

  cuadrillas() {
    return this.http.obtener<tipos.CuadrillaParaElDia[]>(`${RUTA}/cuadrillas`);
  }

  pantalla(consulta: tipos.ConsultaDelDia) {
    return this.http.obtener<tipos.PantallaDelDia>(`${RUTA}/pantalla`, { ...consulta });
  }

  guardar(dia: tipos.DiaPorGuardar) {
    return this.http.crear<tipos.RespuestaDelDia>(RUTA, dia);
  }

  obtener(diaId: string) {
    return this.http.obtener<tipos.DiaGuardado>(`${RUTA}/${diaId}`);
  }

  corregir(diaId: string, correccion: tipos.CorreccionPorGuardar) {
    return this.http.reemplazar<tipos.RespuestaDelDia>(`${RUTA}/${diaId}`, correccion);
  }

  anular(diaId: string, motivo: string) {
    return this.http.crear<tipos.RespuestaDelDia>(`${RUTA}/${diaId}/anular`, { motivo });
  }

  pendientes() {
    return this.http.obtener<tipos.PendientesDeDias>(`${RUTA}/pendientes`);
  }

  atender(revisionId: string, atencion: tipos.AtencionPorGuardar) {
    return this.http.crear<tipos.RespuestaDelDia>(`${RUTA}/revisiones/${revisionId}/atender`, atencion);
  }

  sinTrabajo(asistenciaId: string, motivo: string) {
    return this.http.crear<tipos.RespuestaDelDia>(`${RUTA}/asistencias/${asistenciaId}/sin-trabajo`, { motivo });
  }

  guardarBorrador(consulta: tipos.ConsultaDelDia, contenido: tipos.ContenidoDelDia, versionBase: number | null = null) {
    const cuerpo = { ...consulta, contenido, versionBase };
    return this.http.reemplazar<{ guardadoEn: string }>(`${RUTA}/borrador`, cuerpo);
  }

  descartarBorrador(consulta: tipos.ConsultaDelDia) {
    return this.http.eliminar(`${RUTA}/borrador?${new URLSearchParams({ ...consulta }).toString()}`);
  }

  personas(consulta: tipos.ConsultaDelDia, buscar: string) {
    return this.http.obtener<tipos.PersonaDeLaPantalla[]>(`${RUTA}/personas`, { ...consulta, buscar });
  }

  personasFuera(fecha: string, buscar: string) {
    return this.http.obtener<PersonaFueraDeLaFecha[]>(`${RUTA}/personas-fuera`, { fecha, buscar });
  }

  datosParaAltas(consulta: tipos.ConsultaDelDia) {
    return this.http.obtener<tipos.DatosParaAltasDelDia>(`${RUTA}/datos-para-altas`, { ...consulta });
  }

  posiblesDuplicados(personas: PersonaDeAltaRapida[]) {
    return this.http.crear<{ posibles: boolean[] }>(`${RUTA}/posibles-duplicados`, { personas });
  }
}

export const apiDiasDeCuadrilla = new ApiDiasDeCuadrilla(clienteHttp);
