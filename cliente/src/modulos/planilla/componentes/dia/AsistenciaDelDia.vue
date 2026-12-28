<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { franjaDelDia, notaDeDescanso } from '../../composables/dia/descanso-del-dia';
import { avisoDeCombinacion } from '../../composables/dia/combinacion-del-dia';
import * as reglas from '../../composables/dia/reglas-del-dia';
import { causasDeUnaPersona, causasParaTodos, NOTA_DEL_SABADO } from '../../composables/dia/causas-del-dia';
import { esCorta, ofreceElSabado, usarHorario } from '../../composables/dia/horario-del-dia';
import type { CausaDelDiaIncompleto, HorarioDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';
import { avisoSinDiasAntes } from '../../composables/dia/textos-del-dia';
import FilaDeAsistencia from './FilaDeAsistencia.vue';
import HorarioDelDia from './HorarioDelDia.vue';
import OpcionesDelDia from './OpcionesDelDia.vue';

/** ¿Quién vino? Todos presentes como se propuso; solo se toca a quien es distinto. */
const props = defineProps<{
  formas: reglas.Formas;
  fecha: string;
  primerDia?: boolean;
  desde?: string | null;
  horario?: HorarioDeLaPantalla;
}>();
const conSabado = computed(() => ofreceElSabado(dia.value, props.fecha, props.horario));
/** Alguien faltó, pidió permiso o se quitó: se guarda en el borrador al momento. */
const emit = defineEmits<{ falta: [] }>();
const dia = defineModel<edicion.DiaEnEdicion>({ required: true });
const abierta = ref<string | null>(null);
const incompletos = computed(() => reglas.hayQuePreguntarLaCausa(dia.value, props.formas));
const sinMarcar = computed(() => dia.value.personas.filter((p) => !p.situacion && p.yaAnotado < 1));
/** El primer día, cualquiera; en descanso o asueto, los de la cuadrilla. */
const porMarcar = computed(() =>
  props.primerDia
    ? sinMarcar.value
    : sinMarcar.value.filter((p) => p.descanso === 'si' && !p.prestado && !p.esNuevoEnLaFinca),
);
const marcarATodos = () => porMarcar.value.forEach((p) => edicion.marcar(dia.value, p, 'presente'));
const franja = computed(() => franjaDelDia(dia.value.personas, props.fecha));
const pendiente = computed(() => reglas.sinCausa(dia.value, props.formas).length > 0);
/** Se pregunta mientras alguien no tenga motivo; contestada para todos, queda a la vista para cambiarla. */
const preguntaGeneral = computed(() => incompletos.value && (pendiente.value || !!dia.value.causaComun));

const pregunta = ref<HTMLElement | null>(null);
/** El primer medio día pregunta la causa arriba de la lista: que se vea. */
const verLaPregunta = () => void nextTick(() => pregunta.value?.scrollIntoView({ block: 'nearest' }));

type Eleccion = 'vino' | 'medio' | 'horas' | 'falto' | 'permiso' | 'no_le_tocaba';

/** En un día corto, «Se fue antes» ya dice por qué; se puede cambiar abajo. */
function ponerHoras(persona: edicion.PersonaDelDiaEnEdicion): void {
  edicion.ponerUnasHoras(dia.value, persona);
  if (esCorta(persona) && !dia.value.causaComun) persona.causa ??= 'acordado';
}

/** «Así es nuestro sábado» no es un porqué de medio día: es el horario de ese día, para todos. */
function porElSabado(causa: CausaDelDiaIncompleto): boolean {
  const esDelHorario = causa === 'horario_normal' && !dia.value.horasCortas && props.horario?.modo === 'se_pregunta';
  if (esDelHorario) usarHorario(dia.value, '4');
  return esDelHorario;
}

function elegir(persona: edicion.PersonaDelDiaEnEdicion, valor: Eleccion): void {
  // «Vino unas horas» deja la fila abierta: falta escribir cuántas.
  if (valor === 'horas') return ponerHoras(persona);
  if (valor === 'falto' || valor === 'permiso' || valor === 'no_le_tocaba') {
    abierta.value = null;
    edicion.marcar(dia.value, persona, valor);
    return emit('falta');
  }
  edicion.ponerMedioDia(dia.value, persona, valor === 'medio');
  // Con medio día todavía falta el motivo: la fila sigue abierta para decirlo ahí mismo.
  if (valor !== 'medio' || persona.descanso === 'si' || dia.value.causaComun) abierta.value = null;
}

function sacar(persona: edicion.PersonaDelDiaEnEdicion): void {
  abierta.value = null;
  edicion.sacarDelDia(dia.value, persona);
  emit('falta');
}

function medioDiaParaTodos(): void {
  edicion.alternarMedioDiaParaTodos(dia.value);
  if (incompletos.value && !dia.value.causaComun) verLaPregunta();
}
</script>

<template>
  <section class="space-y-2" aria-labelledby="titulo-quien-vino">
    <p v-if="franja" class="rounded-xl bg-trigo-300/40 p-3 text-sm font-medium dark:bg-trigo-500/20" role="status">
      {{ franja }}
    </p>
    <h2 id="titulo-quien-vino" class="text-lg font-semibold">
      ¿Quién vino?
      <span class="font-normal text-tierra-600 dark:text-tierra-300">
        {{ dia.nadieTrabajo ? 'Nadie' : `${edicion.presentes(dia).length} de ${dia.personas.length}` }}
      </span>
    </h2>
    <p v-if="dia.nadieTrabajo" class="rounded-xl bg-trigo-300/30 p-3 text-sm" role="status">
      Marcó que nadie trabajó ese día.
      <BotonBase variante="secundario" pequeno @click="dia.nadieTrabajo = false">No, sí trabajaron</BotonBase>
    </p>
    <template v-else>
      <p v-if="primerDia && sinMarcar.length" class="rounded-xl bg-trigo-300/30 p-3 text-sm" role="status">
        {{ avisoSinDiasAntes(desde) }}
      </p>
      <HorarioDelDia v-model="dia" :fecha="fecha" :horario="horario" />
      <div class="flex flex-wrap gap-2">
        <BotonBase v-if="porMarcar.length" variante="secundario" pequeno @click="marcarATodos">
          Marcar a todos
        </BotonBase>
        <BotonBase v-if="!dia.horasCortas" variante="secundario" pequeno @click="medioDiaParaTodos">
          {{ edicion.todosDeMedioDia(dia) ? 'Todo el día para todos' : 'Medio día para todos' }}
        </BotonBase>
        <BotonBase
          v-if="!dia.personas.some((p) => p.candado)"
          variante="fantasma"
          pequeno
          @click="dia.nadieTrabajo = true"
        >
          Nadie trabajó
        </BotonBase>
      </div>
      <div
        v-if="preguntaGeneral"
        ref="pregunta"
        class="space-y-2 rounded-xl bg-trigo-300/30 p-3"
        :role="pendiente ? 'alert' : undefined"
      >
        <p class="font-medium">{{ reglas.preguntaDeLaCausa(dia) }}</p>
        <p class="text-sm">La respuesta vale para todos; si alguno fue distinto, toque su nombre.</p>
        <OpcionesDelDia
          etiqueta="Por qué no fue el día entero"
          :opciones="causasParaTodos(fecha, conSabado)"
          :elegida="dia.causaComun"
          @elegir="porElSabado($event) || (dia.causaComun = $event)"
        />
        <p v-if="conSabado" class="text-sm">{{ NOTA_DEL_SABADO }}</p>
      </div>
      <ul class="space-y-1.5">
        <FilaDeAsistencia
          v-for="persona in dia.personas"
          :key="persona.ref"
          :persona="persona"
          :abierta="abierta === persona.ref"
          :incompleta="reglas.estaIncompleto(dia, persona, formas)"
          :causa="reglas.causaDe(dia, persona)"
          :causas="causasDeUnaPersona(fecha, conSabado)"
          :aviso="avisoDeCombinacion(dia, persona, formas)"
          :por-hora="reglas.vaPorHora(dia, persona.ref, formas)"
          :directo="primerDia"
          :descanso="franja ? null : notaDeDescanso(persona)"
          @abrir="abierta = abierta === persona.ref ? null : persona.ref"
          @eleccion="elegir(persona, $event)"
          @causa="porElSabado($event) || (persona.causa = $event)"
          @extra="edicion.escribirHorasExtra(persona, $event)"
          @horas="edicion.escribirUnasHoras(dia, persona, $event)"
          @quitar="edicion.quitarPersona(dia, persona.ref)"
          @sacar="sacar(persona)"
          @cerrar="abierta = null"
        />
      </ul>
    </template>
  </section>
</template>
