import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type * as tipos from './dias-de-cuadrilla.tipos';
import type { PersonaFueraDeLaFecha } from './jornadas.tipos';
import type { PersonaDeAltaRapida } from './trabajadores.api';

export type * from './dias-de-cuadrilla.tipos';

const RUTA = '/planilla/dias-de-cuadrilla';

/**
 * Con mala señal una petición puede quedarse minutos sin fallar. El día se da por no enviado a los 25 segundos (el
 * reintento lleva la misma clave); el borrador y la pregunta por parecidos, que van antes, esperan menos.
 */
export const LIMITE_DEL_DIA_MS = 25_000;
export const LIMITE_DE_APOYO_MS = 8_000;

/** El día de la cuadrilla: preparar la pantalla, guardar el día y lo que ayuda a armarlo. */
export class ApiDiasDeCuadrilla {
  constructor(private readonly http: ClienteHttp) {}

  cuadrillas() {
    return this.http.obtener<tipos.CuadrillaParaElDia[]>(`${RUTA}/cuadrillas`);
  }

  asuetos(cuadrillaId: string, desde: string) {
    return this.http.obtener<tipos.AsuetoDeLaSemana[]>(`${RUTA}/asuetos`, { cuadrillaId, desde });
  }

  pantalla(consulta: tipos.ConsultaDelDia) {
    return this.http.obtener<tipos.PantallaDelDia>(`${RUTA}/pantalla`, { ...consulta });
  }

  guardar(dia: tipos.DiaPorGuardar) {
    return this.http.crear<tipos.RespuestaDelDia>(RUTA, dia, { limiteMs: LIMITE_DEL_DIA_MS });
  }

  obtener(diaId: string) {
    return this.http.obtener<tipos.DiaGuardado>(`${RUTA}/${diaId}`);
  }

  corregir(diaId: string, correccion: tipos.CorreccionPorGuardar) {
    const opciones = { limiteMs: LIMITE_DEL_DIA_MS };
    return this.http.reemplazar<tipos.RespuestaDelDia>(`${RUTA}/${diaId}`, correccion, opciones);
  }

  anular(diaId: string, motivo: string) {
    return this.http.crear<tipos.RespuestaDelDia>(`${RUTA}/${diaId}/anular`, { motivo });
  }

  faltas(filtro: tipos.FiltroDeFaltas = {}) {
    return this.http.obtener<tipos.FaltaPorClasificar[]>(`${RUTA}/faltas`, { ...filtro });
  }

  /** Los días de la semana que termina en `fecha` en que la cuadrilla no anotó nada. */
  porAnotar(cuadrillaId: string, fecha: string) {
    return this.http.obtener<string[]>(`${RUTA}/sin-anotar`, { cuadrillaId, fecha });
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

  /** Se envía aunque haya una casilla mal escrita: esa cifra viaja vacía y lo demás no se pierde. */
  guardarBorrador(consulta: tipos.ConsultaDelDia, contenido: tipos.ContenidoDelDia, versionBase: number | null = null) {
    const cuerpo = { ...consulta, contenido, versionBase };
    const opciones = { limiteMs: LIMITE_DE_APOYO_MS, admiteNumerosMalEscritos: true };
    return this.http.reemplazar<{ guardadoEn: string }>(`${RUTA}/borrador`, cuerpo, opciones);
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
    const opciones = { limiteMs: LIMITE_DE_APOYO_MS };
    return this.http.crear<{ posibles: boolean[] }>(`${RUTA}/posibles-duplicados`, { personas }, opciones);
  }
}

export const apiDiasDeCuadrilla = new ApiDiasDeCuadrilla(clienteHttp);
