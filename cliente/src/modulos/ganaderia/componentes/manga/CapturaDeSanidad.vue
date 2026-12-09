<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { Syringe, Users } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { rotuloDeAnimalEnManga } from '../../composables/pesos/captura-de-manga';
import type { EdicionDeAplicacion } from '../../composables/sanidad/edicion-de-aplicacion';
import type { CapturaDeSanidadDesenvuelta } from '../../composables/sanidad/tipos-de-sanidad';
import CamposDeAplicacion from '../sanidad/CamposDeAplicacion.vue';

/**
 * Aplicar en serie: se elige el producto una vez; luego, por cada animal, se escribe el arete y se pulsa Intro (o se toca
 * el animal). Con un lote, un solo botón lo aplica a todos los que faltan, después de mostrar el resumen.
 */
const props = defineProps<{ captura: CapturaDeSanidadDesenvuelta }>();
const texto = defineModel<string>('texto', { required: true });
const edicion = defineModel<EdicionDeAplicacion>('edicion', { required: true });
const campoDeArete = ref<HTMLElement | null>(null);

const enfocarArete = async (): Promise<void> => {
  await nextTick();
  campoDeArete.value?.querySelector('input')?.focus();
};

async function aplicarAlEscrito(): Promise<void> {
  if (await props.captura.aplicarAlEscrito()) await enfocarArete();
}

async function aplicarAlTocado(animal: Parameters<typeof props.captura.aplicarA>[0]): Promise<void> {
  if (await props.captura.aplicarA(animal)) await enfocarArete();
}
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase>
      <h2 class="mb-3 font-semibold">¿Qué se aplica?</h2>
      <CamposDeAplicacion v-model="edicion" :productos="captura.productos" :errores="captura.errores" sin-fecha />
      <p v-if="!captura.productos.length" class="mt-3 text-sm text-tierra-600 dark:text-tierra-300" role="status">
        No hay productos sanitarios activos. Pida al administrador que los registre en «Productos sanitarios».
      </p>
    </TarjetaBase>

    <TarjetaBase v-if="captura.pendientes" class="space-y-3">
      <p class="text-sm">
        Faltan <strong>{{ captura.pendientes.length }}</strong> animales del lote por recibir el producto.
      </p>
      <BotonBase
        :icono="Users"
        :cargando="captura.enviando"
        :deshabilitado="!!captura.falta || !captura.pendientes.length"
        class="min-h-12 w-full sm:w-auto"
        @click="captura.aplicarALote"
      >
        Aplicar a todo el lote
      </BotonBase>
      <p v-if="captura.falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
        {{ captura.falta }}
      </p>
    </TarjetaBase>

    <form @submit.prevent="aplicarAlEscrito">
      <TarjetaBase class="space-y-4">
        <div ref="campoDeArete">
          <CampoTexto
            v-model="texto"
            etiqueta="Arete del animal"
            tipo="search"
            modo-de-entrada="numeric"
            sin-correccion
            autocompletar="off"
            placeholder="Escriba el arete y pulse Intro"
          />
        </div>
        <p v-if="captura.aviso" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ captura.aviso }}</p>
        <ul
          v-if="captura.candidatos.length"
          class="divide-y divide-tierra-200 overflow-hidden rounded-xl border border-tierra-200 dark:divide-tierra-700 dark:border-tierra-700"
          aria-label="Animales que coinciden: toque uno para aplicarle el producto"
        >
          <li v-for="animal in captura.candidatos" :key="animal.id">
            <button
              type="button"
              class="min-h-12 w-full px-3 py-2 text-left font-medium hover:bg-tierra-50 focus-visible:bg-tierra-100 focus-visible:outline-none disabled:opacity-60 dark:hover:bg-tierra-800 dark:focus-visible:bg-tierra-800"
              :disabled="!!captura.falta"
              @click="aplicarAlTocado(animal)"
            >
              {{ rotuloDeAnimalEnManga(animal) }}
            </button>
          </li>
        </ul>
        <div class="flex flex-wrap items-center justify-end gap-3">
          <p v-if="captura.falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
            {{ captura.falta }}
          </p>
          <BotonBase
            tipo="submit"
            :icono="Syringe"
            :cargando="captura.enviando"
            :deshabilitado="!!captura.falta"
            class="min-h-12 w-full sm:w-auto"
          >
            Aplicar
          </BotonBase>
        </div>
      </TarjetaBase>
    </form>
  </div>
</template>
