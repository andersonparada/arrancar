<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { labores } from '../../composables/dia/labores-para-elegir';
import { tituloDeTarjeta } from '../../composables/dia/textos-del-dia';
import type { FormaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

/** Dos toques: «Agregar labor» y la labor. Las que ya tienen precio van primero. */
const props = defineProps<{ formas: FormaDeLaPantalla[] }>();
const emit = defineEmits<{ elegir: [forma: FormaDeLaPantalla] }>();
const abierto = ref(false);
const buscar = ref('');
const raiz = ref<HTMLElement | null>(null);
/** La lista se abre encima de la barra fija: se sube para que se vea. */
async function alternar(): Promise<void> {
  abierto.value = !abierto.value;
  await nextTick();
  if (abierto.value) raiz.value?.scrollIntoView?.({ block: 'start' });
}
const grupos = computed(() => labores(props.formas, buscar.value));

function elegir(forma: FormaDeLaPantalla): void {
  abierto.value = false;
  buscar.value = '';
  emit('elegir', forma);
}
</script>

<template>
  <div ref="raiz" class="scroll-mt-16 space-y-2">
    <BotonBase class="w-full" variante="secundario" :aria-expanded="abierto" @click="alternar">
      {{ abierto ? 'Cerrar la lista de labores' : 'Agregar labor' }}
    </BotonBase>
    <div v-if="abierto" class="space-y-2 rounded-xl p-2 ring-1 ring-tierra-200 dark:ring-tierra-700">
      <CampoTexto v-if="formas.length > 8" v-model="buscar" etiqueta="Buscar labor" tipo="search" />
      <div v-for="grupo in grupos" :key="grupo.titulo" class="space-y-1">
        <p class="text-xs font-semibold tracking-wide text-tierra-600 uppercase dark:text-tierra-300">
          {{ grupo.titulo }}
        </p>
        <BotonBase
          v-for="forma in grupo.formas"
          :key="forma.formaDeLaborId"
          class="w-full !justify-start"
          variante="secundario"
          @click="elegir(forma)"
        >
          {{ tituloDeTarjeta(forma) }}
        </BotonBase>
      </div>
      <p v-if="!grupos.length" class="text-sm text-tierra-600 dark:text-tierra-300">No hay ninguna con ese nombre.</p>
    </div>
  </div>
</template>
