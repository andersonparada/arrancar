import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiJornadas, type Jornada, type PersonaSugerida } from '../../servicios/jornadas.api';
import {
  conDatosDeSugeridas,
  cuadra,
  loQueFalta,
  parteDeAsistente,
  partesPropuestas,
  repartirUnidades,
  textoDeLoQueFalta,
  tocarPersona,
  type ParteEnEdicion,
} from './edicion-de-reparto';
import { avisosAntesDeGuardar, erroresDeLaParte, erroresDeLasNuevas } from './partes-que-se-envian';
import { propuestaDe } from './propuesta-de-reparto';
import { usarEnvioDelReparto } from './usar-envio-del-reparto';
import { usarPersonasDelReparto } from './usar-personas-del-reparto';

const SIN_SUGERIDAS: PersonaSugerida[] = [];

/** Lo que ya se repartió, lo que traía la jornada corregida o, si no hay nada, los de la última vez. */
function partesIniciales(jornada: Jornada, sugeridas: PersonaSugerida[], mixto: 'tarea' | 'dia_y_tarea') {
  const guardados = jornada.asistentes?.length ? jornada.asistentes : propuestaDe(jornada.id);
  if (!guardados.length) return partesPropuestas(sugeridas, jornada.personas, mixto);
  return conDatosDeSugeridas(
    guardados.map((a) => parteDeAsistente(a, mixto)),
    sugeridas,
  );
}

function usarCargaDelReparto(jornadaId: string, partes: Ref<ParteEnEdicion[]>, mixto: 'tarea' | 'dia_y_tarea') {
  const jornada = ref<Jornada | null>(null);
  const carga = usarCarga(
    async () => {
      const [actual, sugeridas] = await Promise.all([apiJornadas.obtener(jornadaId), apiJornadas.sugeridas(jornadaId)]);
      // Al volver a cargar se conserva lo que ya se llenó; solo se actualiza la jornada.
      if (!jornada.value) partes.value = partesIniciales(actual, sugeridas, mixto);
      jornada.value = actual;
      return sugeridas;
    },
    SIN_SUGERIDAS,
    'No se pudo cargar la jornada.',
  );
  return { jornada, sugeridas: carga.datos, cargando: carga.cargando, fallo: carga.fallo, recargar: carga.cargar };
}

/** Cómo propone la empresa repartir: qué se paga al mixto con tareas y cómo se dividen las unidades. */
function configuracionDelReparto() {
  const sesion = usarSesion();
  return {
    mixto: sesion.config<'tarea' | 'dia_y_tarea'>('planilla.cuadrillas.mixto_con_tareas', 'tarea'),
    modo: sesion.config<'partes_iguales' | 'segun_jornales'>(
      'planilla.cuadrillas.reparto_de_unidades',
      'partes_iguales',
    ),
  };
}

/** Repartir una jornada entre personas con nombre: se toca a cada quien hasta que todo cuadre. */
export function usarReparto(jornadaId: string) {
  const { mixto, modo } = configuracionDelReparto();
  const partes = ref<ParteEnEdicion[]>([]);
  const carga = usarCargaDelReparto(jornadaId, partes, mixto);
  const envio = usarEnvioDelReparto(carga.jornada, partes);
  const falta = computed(() =>
    carga.jornada.value ? loQueFalta(carga.jornada.value, partes.value) : { personas: 0, jornales: 0, unidades: 0 },
  );

  return {
    ...carga,
    ...envio,
    partes,
    modo,
    personas: usarPersonasDelReparto(jornadaId, partes, mixto),
    textoDeLaBarra: computed(() => textoDeLoQueFalta(falta.value, carga.jornada.value?.unidad ?? null)),
    cuadra: computed(() => cuadra(falta.value, partes.value)),
    avisosAntesDeGuardar: computed(() => avisosAntesDeGuardar(partes.value)),
    erroresDeAltas: computed(() => erroresDeLasNuevas(envio.errores.value, partes.value, envio.enviadas.value)),
    erroresDe: (clave: string) => erroresDeLaParte(envio.errores.value, envio.enviadas.value.indexOf(clave)),
    tocar: (sugerida: PersonaSugerida) => (partes.value = tocarPersona(partes.value, sugerida, mixto)),
    dividirUnidades: () => (partes.value = repartirUnidades(partes.value, carga.jornada.value?.unidades ?? '0', modo)),
    quitarATodas: () => (partes.value = []),
  };
}
