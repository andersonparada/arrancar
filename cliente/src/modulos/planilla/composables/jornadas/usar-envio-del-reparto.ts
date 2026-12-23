import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiJornadas, type Jornada, type RespuestaDeJornada } from '../../servicios/jornadas.api';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import { personaAEnviar } from '../trabajadores/edicion-de-alta-rapida';
import type { ParteEnEdicion } from './edicion-de-reparto';
import { asistentesAEnviar, avisosAntesDeGuardar, nombreDeLaParte } from './partes-que-se-envian';
import { olvidarPropuesta } from './propuesta-de-reparto';
import { nombreDeLaCuadrilla } from './situaciones';
import { textoDeDuplicados } from './textos-de-las-altas';

/** Cuáles de las personas nuevas se parecen a alguien ya registrado; si no se puede revisar, lo dirá el guardado. */
async function parecidas(jornadaId: string, partes: ParteEnEdicion[]): Promise<string[]> {
  const nuevas = partes.filter((p) => p.nueva);
  // La revisión busca en toda la empresa y el servidor la niega sin este permiso.
  if (!nuevas.length || !usarSesion().puede('planilla.trabajadores.crear')) return [];
  try {
    const personas = nuevas.map((p) => personaAEnviar(p.nueva!));
    const { posibles } = await apiJornadas.posiblesDuplicados(jornadaId, personas);
    return nuevas.filter((_, i) => posibles[i]).map(nombreDeLaParte);
  } catch {
    return [];
  }
}

function mensajeDeConfirmacion(jornada: Jornada, partes: ParteEnEdicion[]): string {
  const altas = partes.filter((p) => p.nueva).length;
  const resumen = `Jornada del ${formatearFecha(jornada.fecha)} de ${nombreDeLaCuadrilla(jornada)}, entre ${partes.length} persona(s).`;
  const reemplaza = jornada.repartidaEn ? ' El reparto anterior se anula y se crean de nuevo sus días y unidades.' : '';
  const nuevas = altas
    ? ` Se darán de alta ${altas} persona(s), que empiezan a trabajar ese día o el primer día que usted anotó.`
    : '';
  return [`${resumen}${reemplaza}${nuevas}`, ...avisosAntesDeGuardar(partes)].join(' ');
}

/** Con altas nuevas, al reemplazar un reparto o con tareas que no se pagan se confirma, diciendo qué va a pasar. */
async function confirmar(jornada: Jornada, partes: ParteEnEdicion[]): Promise<boolean> {
  const hayAltas = partes.some((p) => p.nueva);
  if (!hayAltas && !jornada.repartidaEn && !avisosAntesDeGuardar(partes).length) return true;
  const duplicados = textoDeDuplicados(await parecidas(jornada.id, partes));
  return usarAvisos().confirmar({
    titulo: 'Guardar el reparto',
    mensaje: `${mensajeDeConfirmacion(jornada, partes)}${duplicados}`,
    textoConfirmar: 'Repartir',
  });
}

type Claves = ReturnType<typeof usarClaveDeEnvio>;

async function mandarReparto(jornada: Jornada, partes: ParteEnEdicion[], claves: Claves): Promise<RespuestaDeJornada> {
  const reparto = { repartidaEn: jornada.repartidaEn, asistentes: asistentesAEnviar(partes) };
  const respuesta = await apiJornadas.repartir(jornada.id, { ...reparto, claveDeIdempotencia: claves.para(reparto) });
  claves.olvidar();
  olvidarPropuesta(jornada.id);
  return respuesta;
}

/** Manda el reparto completo; si alguien cambió la jornada, se conserva lo llenado y se ofrece volver a cargarla. */
export function usarEnvioDelReparto(jornada: Ref<Jornada | null>, partes: Ref<ParteEnEdicion[]>) {
  const { enviando, errores, enviar } = usarFormulario();
  const claves = usarClaveDeEnvio();
  const resultado = ref<RespuestaDeJornada | null>(null);
  const cambiada = ref(false);
  /** Las claves en el orden en que se mandaron: con ellas un error `asistentes.N` llega a su persona. */
  const enviadas = ref<string[]>([]);

  async function mandar(actual: Jornada): Promise<void> {
    try {
      resultado.value = await mandarReparto(actual, partes.value, claves);
    } catch (error) {
      cambiada.value = error instanceof ErrorApi && error.codigo === 'reparto_cambiado';
      throw error;
    }
  }

  async function guardar(): Promise<void> {
    const actual = jornada.value;
    if (!actual || !(await confirmar(actual, partes.value))) return;
    cambiada.value = false;
    enviadas.value = partes.value.map((parte) => parte.clave);
    await enviar(() => mandar(actual));
  }

  return { enviando, errores, enviadas, resultado, cambiada, guardar };
}
