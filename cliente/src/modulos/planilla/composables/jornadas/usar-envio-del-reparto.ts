import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiJornadas, type Jornada, type RespuestaDeJornada } from '../../servicios/jornadas.api';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import { asistentesAEnviar, type ParteEnEdicion } from './edicion-de-reparto';
import { olvidarPropuesta } from './propuesta-de-reparto';
import { nombreDeLaCuadrilla } from './situaciones';

/** Con altas nuevas o al reemplazar un reparto se confirma, diciendo qué va a pasar. */
async function confirmar(jornada: Jornada, partes: ParteEnEdicion[]): Promise<boolean> {
  const altas = partes.filter((p) => p.nueva).length;
  if (!altas && !jornada.repartidaEn) return true;
  const resumen = `Jornada del ${formatearFecha(jornada.fecha)} de ${nombreDeLaCuadrilla(jornada)}, entre ${partes.length} persona(s).`;
  const reemplaza = jornada.repartidaEn ? ' El reparto anterior se anula y se crean de nuevo sus días y unidades.' : '';
  const nuevas = altas ? ` Se darán de alta ${altas} persona(s), que empiezan a trabajar ese día.` : '';
  return usarAvisos().confirmar({
    titulo: 'Guardar el reparto',
    mensaje: `${resumen}${reemplaza}${nuevas}`,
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
    await enviar(() => mandar(actual));
  }

  return { enviando, errores, resultado, cambiada, guardar };
}
