<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ChevronDown, Lock } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { nombreDe, type PersonaDelDiaEnEdicion } from '../../composables/dia/edicion-del-dia';
import { estadoDe, notaDe } from '../../composables/dia/estado-de-la-persona';
import { esCorta } from '../../composables/dia/horario-del-dia';
import type { CausasParaElegir } from '../../composables/dia/causas-del-dia';
import type { CausaDelDiaIncompleto } from '../../servicios/dias-de-cuadrilla.tipos';
import HorasExtraDelDia from './HorasExtraDelDia.vue';
import OpcionesDelDia from './OpcionesDelDia.vue';
import UnasHorasDelDia from './UnasHorasDelDia.vue';

/** Una persona: su nombre abre lo que se puede decir de ella ese día. */
const props = defineProps<{
  persona: PersonaDelDiaEnEdicion;
  abierta: boolean;
  /** Le falta parte del día: se pregunta o se corrige el porqué. */
  incompleta: boolean;
  causa: CausaDelDiaIncompleto | null;
  causas: CausasParaElegir;
  porHora: boolean;
  /** Sus labores quizá no se puedan guardar juntas. */
  aviso?: string | null;
  /** Sin marcar en un primer día: el toque dice que vino, sin abrir nada. */
  directo?: boolean;
  /** Le toca descanso o asueto y la franja de arriba no lo dice por toda la lista. */
  descanso?: string | null;
}>();
const emit = defineEmits<{
  abrir: [];
  eleccion: [valor: 'vino' | 'medio' | 'horas' | 'falto' | 'permiso' | 'no_le_tocaba'];
  causa: [valor: CausaDelDiaIncompleto];
  extra: [horas: string];
  horas: [horas: string];
  quitar: [];
  sacar: [];
  cerrar: [];
}>();
const fila = ref<HTMLElement | null>(null);
const boton = ref<HTMLButtonElement | null>(null);
watch(
  () => props.abierta,
  (abierta) => abierta && void nextTick(() => fila.value?.scrollIntoView({ block: 'nearest' })),
);
/** Al elegir se cierra el menú: el foco vuelve a su nombre para no perderse. */
const volverAlNombre = () => boton.value?.focus({ preventScroll: true });
function elegir(valor: Eleccion): void {
  if (valor !== 'horas') volverAlNombre();
  if (valor === 'no_vino') emit('sacar');
  else emit('eleccion', valor);
}
function cerrar(): void {
  if (!props.abierta) return;
  volverAlNombre();
  emit('cerrar');
}
function sacar(): void {
  volverAlNombre();
  emit('sacar');
}

const AYUDA_DE_NO_LE_TOCABA = '«Hoy no le tocaba» es para su descanso, o para el eventual que no se llamó.';
const OPCIONES = {
  vino: 'Vino',
  medio: 'Medio día',
  horas: 'Vino unas horas',
  falto: 'Faltó',
  permiso: 'Pidió permiso',
  no_le_tocaba: 'Hoy no le tocaba',
};
/** En su día libre no falta ni pide permiso: o vino, o queda sin marcar. */
const OPCIONES_EN_DESCANSO = { vino: 'Vino', medio: 'Medio día', horas: 'Vino unas horas', no_vino: 'No vino' };
/** En un día corto no hay «medio día»: o vino, o se fue antes. */
const OPCIONES_EN_DIA_CORTO = {
  vino: 'Vino',
  horas: 'Se fue antes',
  falto: 'Faltó',
  permiso: 'Pidió permiso',
  no_le_tocaba: 'Hoy no le tocaba',
};
const corto = computed(() => esCorta(props.persona));
const enDescanso = computed(() => props.persona.descanso === 'si');
/** En un día corto, «Se fue antes» ya dio el motivo: no se vuelve a preguntar, salvo que fuera otro. */
const otroMotivo = ref(false);
const yaDicho = computed(() => corto.value && props.causa === 'acordado' && !enDescanso.value && !otroMotivo.value);
type Eleccion = keyof typeof OPCIONES | keyof typeof OPCIONES_EN_DESCANSO;
const opciones = computed(() => {
  if (enDescanso.value) return OPCIONES_EN_DESCANSO as Record<Eleccion, string>;
  return (corto.value ? OPCIONES_EN_DIA_CORTO : OPCIONES) as Record<Eleccion, string>;
});
const marcaDirecta = computed(
  () =>
    (props.directo || props.persona.esNuevoEnLaFinca || enDescanso.value) &&
    !props.persona.situacion &&
    props.persona.yaAnotado < 1,
);
const tocar = () => (marcaDirecta.value ? emit('eleccion', 'vino') : emit('abrir'));
const estado = computed(() => estadoDe(props.persona, props.incompleta ? (props.causa ?? 'falta') : null));
const elegida = computed(() => {
  const { situacion, medioDia, unasHoras } = props.persona;
  if (situacion === 'presente') return unasHoras !== null ? 'horas' : medioDia ? 'medio' : 'vino';
  return situacion;
});
</script>

<template>
  <li
    ref="fila"
    class="rounded-xl bg-white ring-1 ring-tierra-200 dark:bg-tierra-800/60 dark:ring-tierra-700"
    @keydown.esc="cerrar"
  >
    <button
      ref="boton"
      type="button"
      class="flex min-h-12 w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-campo-500"
      :aria-expanded="abierta && !persona.candado"
      :disabled="!!persona.candado"
      @click="tocar"
    >
      <span class="min-w-0 flex-1">
        <span class="block font-medium break-words">{{ nombreDe(persona) }}</span>
        <span class="block text-xs break-words text-tierra-600 dark:text-tierra-300">{{ notaDe(persona) }}</span>
        <span v-if="descanso" class="block text-xs font-medium">{{ descanso }}</span>
        <span v-if="persona.candado" class="block text-xs">{{ persona.candado }}</span>
      </span>
      <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :class="estado.clase">
        {{ estado.texto }}
      </span>
      <Lock v-if="persona.candado" class="size-4 shrink-0 text-tierra-500" aria-hidden="true" />
      <ChevronDown v-else class="size-4 shrink-0 text-tierra-500" :class="abierta && 'rotate-180'" aria-hidden="true" />
    </button>
    <p v-if="aviso" class="mx-3 mb-2 rounded-lg bg-trigo-300/40 p-2 text-xs dark:bg-trigo-500/20">{{ aviso }}</p>
    <div v-if="abierta && !persona.candado" class="space-y-2 px-3 pb-3">
      <OpcionesDelDia
        :etiqueta="`¿Vino ${nombreDe(persona)}?`"
        :opciones="opciones"
        :elegida="elegida"
        @elegir="elegir"
      />
      <p v-if="!enDescanso" class="text-xs text-tierra-600 dark:text-tierra-300">{{ AYUDA_DE_NO_LE_TOCABA }}</p>
      <UnasHorasDelDia
        v-if="persona.unasHoras !== null"
        :model-value="persona.unasHoras"
        :jornada="persona.horasDeJornada"
        :corto="corto"
        @update:model-value="emit('horas', $event)"
      />
      <p v-if="incompleta && yaDicho" class="text-sm">
        Motivo: se fue antes.
        <BotonBase variante="fantasma" pequeno @click="otroMotivo = true">Fue por otra cosa</BotonBase>
      </p>
      <template v-else-if="incompleta && !enDescanso">
        <p class="text-sm">¿Por qué no fue el día entero?</p>
        <OpcionesDelDia
          etiqueta="Por qué no fue el día entero"
          :opciones="causas"
          :elegida="causa"
          @elegir="emit('causa', $event)"
        />
      </template>
      <HorasExtraDelDia
        v-if="persona.situacion === 'presente' && persona.unasHoras === null && !porHora"
        :model-value="persona.horasExtra"
        :jornada="persona.horasDeJornada"
        :corto="corto"
        @update:model-value="emit('extra', $event)"
      />
      <BotonBase v-if="persona.nueva" variante="fantasma" pequeno @click="emit('quitar')">Quitar de la lista</BotonBase>
      <BotonBase v-else-if="persona.situacion && !enDescanso" variante="fantasma" pequeno @click="sacar">
        No es de esta cuadrilla: quitarlo de hoy
      </BotonBase>
    </div>
  </li>
</template>
