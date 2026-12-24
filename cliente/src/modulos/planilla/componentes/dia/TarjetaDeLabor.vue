<script setup lang="ts">
import { computed } from 'vue';
import { ChevronDown, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { tieneCandado, type DiaEnEdicion, type TarjetaEnEdicion } from '../../composables/dia/edicion-del-dia';
import { textoDelLugar } from '../../composables/dia/lugar-del-dia';
import type { Formas } from '../../composables/dia/reglas-del-dia';
import { sumaDeLaTarjeta, tituloDeTarjeta } from '../../composables/dia/textos-del-dia';
import type { SiembraParaLabores } from '../../servicios/dias-de-cuadrilla.tipos';
import CantidadesDeLaLabor from './CantidadesDeLaLabor.vue';
import ElegirLugar from './ElegirLugar.vue';
import PersonasDeLaLabor from './PersonasDeLaLabor.vue';

/** Cada labor se escribe una sola vez: aquí van su gente, sus cantidades y la suma, siempre a la vista. */
const props = withDefaults(
  defineProps<{
    tarjeta: TarjetaEnEdicion;
    dia: DiaEnEdicion;
    formas: Formas;
    siembras?: SiembraParaLabores[];
    abierta: boolean;
  }>(),
  { siembras: () => [] },
);
const emit = defineEmits<{ alternar: []; quitar: [] }>();
const forma = computed(() => props.formas.get(props.tarjeta.formaDeLaborId)!);
/** Con alguien ya en una planilla, la labor, su lugar y su total no se mueven. */
const bloqueada = computed(() => tieneCandado(props.dia, props.tarjeta));
/** En una labor de siembra se dice primero dónde; en las demás, «¿Dónde?» queda al final, porque es opcional. */
const dondeArriba = computed(
  () => Boolean(props.tarjeta.lugar) || (Boolean(forma.value.enSiembra) && props.siembras.length > 0),
);
const lugar = computed(() => textoDelLugar(props.tarjeta, props.siembras, forma.value.enSiembra));
</script>

<template>
  <li
    :data-tarjeta="tarjeta.clave"
    class="min-w-0 rounded-2xl bg-white ring-1 ring-tierra-200 dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <button
      type="button"
      class="flex min-h-14 w-full items-center gap-2 rounded-2xl px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-campo-500"
      :aria-expanded="abierta"
      @click="emit('alternar')"
    >
      <span class="min-w-0 flex-1">
        <span class="block font-medium">{{ tituloDeTarjeta(forma) }}</span>
        <span class="block text-sm text-tierra-600 dark:text-tierra-300">
          {{ sumaDeLaTarjeta(tarjeta, forma) }}
          <template v-if="lugar">
            ·
            <span :class="tarjeta.faltaElLugar && 'font-semibold text-red-700 dark:text-red-400'">{{ lugar }}</span>
          </template>
        </span>
        <span v-if="forma.seSumaAlDia" class="block text-xs">Se paga aparte del jornal.</span>
      </span>
      <ChevronDown class="size-5 shrink-0" :class="abierta && 'rotate-180'" aria-hidden="true" />
    </button>
    <div v-if="abierta" class="space-y-3 px-3 pb-3">
      <p v-if="!forma.tienePrecio" class="rounded-lg bg-trigo-300/30 p-2 text-sm">
        Falta el precio de esta labor: quedará anotada y la oficina lo pone.
      </p>
      <fieldset v-if="dondeArriba" :disabled="bloqueada" class="min-w-0">
        <legend class="sr-only">Lugar</legend>
        <ElegirLugar :tarjeta="tarjeta" :forma="forma" :siembras="siembras" />
      </fieldset>
      <fieldset :disabled="bloqueada" class="min-w-0">
        <legend class="sr-only">Cantidades</legend>
        <CantidadesDeLaLabor :tarjeta="tarjeta" :dia="dia" :forma="forma" />
      </fieldset>
      <PersonasDeLaLabor :tarjeta="tarjeta" :dia="dia" :formas="formas" />
      <fieldset v-if="!dondeArriba" :disabled="bloqueada" class="min-w-0">
        <legend class="sr-only">Lugar</legend>
        <ElegirLugar :tarjeta="tarjeta" :forma="forma" :siembras="siembras" />
      </fieldset>
      <p v-if="bloqueada" class="text-xs">Tiene gente que ya está en una planilla: no se puede quitar ni cambiar.</p>
      <div class="flex justify-between gap-2">
        <BotonBase v-if="!bloqueada" variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar')">
          Quitar labor
        </BotonBase>
        <span v-else />
        <BotonBase variante="secundario" pequeno @click="emit('alternar')">Listo</BotonBase>
      </div>
    </div>
  </li>
</template>
