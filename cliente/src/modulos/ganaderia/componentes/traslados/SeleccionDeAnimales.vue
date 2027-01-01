<script setup lang="ts">
import { onMounted, ref, useId } from 'vue';
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import {
  agregarAnimales,
  alternarAnimal,
  estaElegido,
  rotuloDeAnimal,
  type AnimalElegible,
} from '../../composables/traslados/seleccion-de-animales';
import { usarBusquedaParaElegir, type LimitesDeBusqueda } from '../../composables/traslados/usar-busqueda-para-elegir';

/**
 * Elegir animales sueltos: se escribe el arete (teclado numérico), se marcan en la lista y quedan a la vista abajo
 * para quitarlos. «Elegir los que se ven» sirve para mover un grupo que ya se filtró.
 */
const SIN_ANIMALES_A_LA_VISTA =
  'No hay animales que usted pueda ver. Si en la finca sí hay, pida a la dueña o al administrador acceso a esa localidad.';

const props = defineProps<{ limites: LimitesDeBusqueda; error?: string | undefined }>();
const elegidos = defineModel<AnimalElegible[]>({ required: true });

const idDelError = useId();
const texto = ref('');
const { resultados, cargando, hayMas, buscar } = usarBusquedaParaElegir(() => props.limites, texto);
onMounted(buscar);

const elegirTodos = () => (elegidos.value = agregarAnimales(elegidos.value, resultados.value));
const ubicacion = (animal: AnimalElegible) =>
  [animal.localidadNombre, animal.parcelaNombre, animal.loteNombre ? `Lote ${animal.loteNombre}` : null]
    .filter(Boolean)
    .join(' · ');
</script>

<template>
  <div class="space-y-3">
    <CampoTexto
      v-model="texto"
      etiqueta="Buscar por arete, DIIO o nombre"
      tipo="search"
      modo-de-entrada="numeric"
      sin-correccion
      placeholder="Ejemplo: 0123"
    />
    <div class="flex items-center justify-between gap-2 text-sm">
      <p class="text-tierra-600 dark:text-tierra-300" aria-live="polite">
        <template v-if="cargando">Buscando…</template>
        <template v-else-if="hayMas">Se ven los primeros {{ resultados.length }}: escriba más del arete.</template>
        <template v-else>{{ resultados.length }} {{ resultados.length === 1 ? 'animal' : 'animales' }}</template>
      </p>
      <BotonBase v-if="resultados.length" variante="fantasma" pequeno @click="elegirTodos">
        Elegir los que se ven
      </BotonBase>
    </div>

    <!-- Marcada como campo, para que al no poder guardar el foco vaya a la primera casilla. -->
    <div
      role="group"
      aria-label="Lista de animales"
      :aria-invalid="!!error && !elegidos.length"
      :aria-describedby="error && !elegidos.length ? idDelError : undefined"
    >
      <ul
        class="max-h-72 divide-y divide-tierra-200 overflow-y-auto rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
      >
        <li v-for="animal in resultados" :key="animal.id">
          <label
            class="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-tierra-50 dark:hover:bg-tierra-800"
          >
            <input
              type="checkbox"
              class="size-5 shrink-0 accent-campo-600"
              :checked="estaElegido(elegidos, animal.id)"
              @change="elegidos = alternarAnimal(elegidos, animal)"
            />
            <span class="min-w-0">
              <span class="block truncate font-medium">{{ rotuloDeAnimal(animal) }}</span>
              <span class="block truncate text-xs text-tierra-500">
                {{ nombreDeCategoria(animal.categoria) }} · {{ ubicacion(animal) }}
              </span>
            </span>
          </label>
        </li>
        <li v-if="!resultados.length && !cargando" class="px-3 py-6 text-center text-sm text-tierra-500">
          {{ texto.trim() ? 'Ningún animal coincide. Pruebe con otro arete.' : SIN_ANIMALES_A_LA_VISTA }}
        </li>
      </ul>
    </div>
    <p v-if="error && !elegidos.length" :id="idDelError" class="text-sm text-red-700 dark:text-red-400" role="alert">
      {{ error }}
    </p>

    <div v-if="elegidos.length" aria-label="Animales elegidos">
      <p class="mb-1 text-sm font-medium">Elegidos: {{ elegidos.length }}</p>
      <ul class="flex flex-wrap gap-1.5">
        <li v-for="animal in elegidos" :key="animal.id">
          <button
            type="button"
            class="inline-flex min-h-8 items-center gap-1 rounded-full bg-campo-100 px-2.5 text-sm text-campo-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-campo-900 dark:text-campo-200"
            :aria-label="`Quitar a ${rotuloDeAnimal(animal)}`"
            @click="elegidos = alternarAnimal(elegidos, animal)"
          >
            {{ rotuloDeAnimal(animal) }}
            <X class="size-3.5" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
