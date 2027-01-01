<script setup lang="ts" generic="T extends string | number | null">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { Check, ChevronDown, Search } from 'lucide-vue-next';
import type { OpcionBuscable } from '../utilidades/busqueda-de-opciones';
import { usarSelectorConBusqueda } from '../composables/usar-selector-con-busqueda';
import { usarPosicionFlotante } from '../composables/usar-posicion-flotante';
import { atajarEscape, CAPA_DE_LA_LISTA } from '../utilidades/panel-flotante';
import { usarErrorDescartable } from '../composables/usar-formulario';

const props = defineProps<{
  etiqueta: string;
  opciones: OpcionBuscable<T>[];
  error?: string;
  /** Una línea que explica el campo; se oculta mientras haya un error. */
  ayuda?: string;
  requerido?: boolean;
  ocultarEtiqueta?: boolean;
  /** Se ve pero no se puede cambiar (p. ej. la cuenta de un movimiento al corregirlo). */
  deshabilitado?: boolean;
  /** Las opciones se buscan en el servidor: el buscador siempre se ve y avisa con `buscar` lo que se escribe. */
  busquedaEnServidor?: boolean;
  /** Una línea al pie de la lista (p. ej. que la búsqueda no encontró a nadie y qué hacer). */
  avisoEnLista?: string | null;
  /** `marca` es para la estructura (menú, encabezados) con los colores de la instalación; `campo` es el de formularios. */
  variante?: 'campo' | 'marca';
  /** Lo que se ve cuando no hay nada elegido (p. ej. «Elija una empresa»). */
  textoVacio?: string;
  /** Las opciones largas se leen enteras, en varias líneas (p. ej. un movimiento del banco en el celular). */
  textoCompleto?: boolean;
}>();
const emit = defineEmits<{ buscar: [texto: string] }>();

const modelo = defineModel<T>();
const id = useId();
const error = usarErrorDescartable(
  () => props.error,
  () => modelo.value,
);
const clasesDelBoton = computed(() =>
  props.variante === 'marca'
    ? 'bg-marca-oscuro/60 text-marca-texto ring-marca-texto/15 focus:ring-acento disabled:opacity-60 text-sm font-medium'
    : 'bg-white ring-tierra-200 focus:ring-campo-500 disabled:bg-tierra-100 disabled:text-tierra-600 sm:text-sm dark:bg-tierra-800 dark:ring-tierra-700 dark:disabled:bg-tierra-900',
);
const clasesDelTexto = computed(() => (props.textoCompleto ? 'min-w-0 break-words' : 'truncate'));
const idLista = `${id}-lista`;
const idDeOpcion = (indice: number): string => `${id}-opcion-${indice}`;

const opcionesRef = computed(() => props.opciones);
const selector = usarSelectorConBusqueda(
  opcionesRef,
  modelo,
  computed(() => !!props.busquedaEnServidor),
);
watch(selector.busqueda, (texto) => {
  if (props.busquedaEnServidor) emit('buscar', texto.trim());
});

const boton = ref<HTMLButtonElement | null>(null);
const raiz = ref<HTMLElement | null>(null);
const campoBusqueda = ref<HTMLInputElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const { estilo: estiloDelPanel } = usarPosicionFlotante(boton, selector.abierto);

function alHacerClicFuera(evento: MouseEvent): void {
  const destino = evento.target as Node;
  // El panel se teletransporta a `body`: no está dentro de `raiz`.
  if (!selector.abierto.value || raiz.value?.contains(destino) || panel.value?.contains(destino)) return;
  selector.cerrar();
}

// En la captura: Escape llega aquí antes que a la ventana, esté donde esté el foco.
function alEscapar(evento: KeyboardEvent): void {
  atajarEscape(evento, () => {
    selector.cerrar();
    boton.value?.focus();
  });
}
function escucharEscape(escuchar: boolean): void {
  if (escuchar) document.addEventListener('keydown', alEscapar, true);
  else document.removeEventListener('keydown', alEscapar, true);
}

onMounted(() => document.addEventListener('mousedown', alHacerClicFuera));
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', alHacerClicFuera);
  if (selector.abierto.value) escucharEscape(false);
});

watch(selector.abierto, async (abierto) => {
  escucharEscape(abierto);
  if (!abierto) return;
  await nextTick();
  (selector.muestraBuscador.value ? campoBusqueda.value : boton.value)?.focus();
});

function alPresionarTecla(evento: KeyboardEvent): void {
  selector.alPresionarTecla(evento);
  if (evento.key === 'Enter') boton.value?.focus();
}

function elegir(opcion: OpcionBuscable<T>): void {
  selector.elegir(opcion);
  boton.value?.focus();
}
</script>

<template>
  <div ref="raiz" class="flex flex-col gap-1.5">
    <label :for="id" :class="ocultarEtiqueta ? 'sr-only' : 'text-sm font-medium text-tierra-700 dark:text-tierra-200'">
      {{ etiqueta }}<span v-if="requerido" class="text-red-600" aria-hidden="true"> *</span>
    </label>
    <div class="relative">
      <button
        :id="id"
        ref="boton"
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        :aria-expanded="selector.abierto.value"
        :aria-controls="idLista"
        :aria-activedescendant="selector.indiceActivo.value >= 0 ? idDeOpcion(selector.indiceActivo.value) : undefined"
        :disabled="deshabilitado"
        :aria-invalid="!!error"
        :aria-describedby="error || ayuda ? `${id}-nota` : undefined"
        :class="clasesDelBoton"
        class="flex w-full items-center justify-between gap-2 overflow-hidden rounded-lg border-0 px-3 py-2.5 text-left text-base ring-1 focus:ring-2 aria-invalid:ring-red-500 disabled:cursor-not-allowed"
        @click="selector.abierto.value ? selector.cerrar() : selector.abrir()"
        @keydown="alPresionarTecla"
      >
        <span :class="clasesDelTexto">{{ selector.textoElegido.value || textoVacio }}</span>
        <ChevronDown
          :class="variante === 'marca' ? 'text-marca-texto/70' : 'text-tierra-400'"
          class="size-4 shrink-0"
          aria-hidden="true"
        />
      </button>

      <Teleport to="body">
        <div
          v-if="selector.abierto.value"
          ref="panel"
          :style="{ ...estiloDelPanel, zIndex: CAPA_DE_LA_LISTA }"
          class="flex max-h-72 flex-col overflow-hidden rounded-lg bg-white shadow-lg ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700"
        >
          <div
            v-if="selector.muestraBuscador.value"
            class="flex items-center gap-2 border-b border-tierra-100 px-3 py-2 dark:border-tierra-700"
          >
            <Search class="size-4 shrink-0 text-tierra-400" aria-hidden="true" />
            <input
              ref="campoBusqueda"
              v-model="selector.busqueda.value"
              type="text"
              placeholder="Buscar…"
              class="w-full border-0 bg-transparent p-0 text-base focus:ring-0 sm:text-sm"
              @keydown="alPresionarTecla"
            />
          </div>
          <ul :id="idLista" role="listbox" :aria-label="etiqueta" class="overflow-y-auto py-1">
            <template v-for="(opcion, indice) in selector.opcionesFiltradas.value" :key="String(opcion.valor)">
              <li
                v-if="opcion.grupo && opcion.grupo !== selector.opcionesFiltradas.value[indice - 1]?.grupo"
                role="presentation"
                class="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-tierra-600 dark:text-tierra-300"
              >
                {{ opcion.grupo }}
              </li>
              <li
                :id="idDeOpcion(indice)"
                role="option"
                :aria-selected="opcion.valor === modelo"
                :aria-disabled="opcion.deshabilitada || undefined"
                class="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                :class="[
                  opcion.deshabilitada
                    ? 'cursor-not-allowed text-tierra-500 dark:text-tierra-400'
                    : 'cursor-pointer text-tierra-800 dark:text-tierra-100',
                  indice === selector.indiceActivo.value ? 'bg-campo-50 dark:bg-tierra-700' : '',
                ]"
                @click="elegir(opcion)"
              >
                <span :class="clasesDelTexto">{{ opcion.texto }}</span>
                <Check v-if="opcion.valor === modelo" class="size-4 shrink-0 text-campo-600" aria-hidden="true" />
              </li>
            </template>
            <li v-if="selector.opcionesFiltradas.value.length === 0" class="px-3 py-2 text-sm text-tierra-500">
              Sin resultados
            </li>
          </ul>
          <p
            v-if="avisoEnLista"
            role="status"
            class="border-t border-tierra-100 px-3 py-2 text-sm dark:border-tierra-700"
          >
            {{ avisoEnLista }}
          </p>
        </div>
      </Teleport>
    </div>
    <p v-if="error" :id="`${id}-nota`" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
    <p v-else-if="ayuda" :id="`${id}-nota`" class="text-xs text-tierra-500">{{ ayuda }}</p>
  </div>
</template>
