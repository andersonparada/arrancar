<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { conFilaCambiada } from '../../../composables/lotes/cambios-de-varios';
import { conArticulo, opcionDe, type EdicionDeLote, type FilaDeLote } from '../../../composables/lotes/edicion-de-lote';
import { conMateria, enBodegaDe, materiaDe, quedaPoco } from '../../../composables/lotes/lote-de-varios';
import { cifra } from '../../../composables/lotes/textos-de-varios';
import { cuantos, enFrase, losDe, unidadEnPlural, unidadSegun } from '@/modulos/core/utilidades/unidades';
import type { PropuestaDeLote } from '../../../servicios/lotes.api';
import PerdidaDeIngrediente from '../PerdidaDeIngrediente.vue';

/** «¿Cuánto usó de…?»: lo que entra manda en las cantidades de lo demás. */
const props = defineProps<{ propuesta: PropuestaDeLote; error?: string; conPerdida: boolean; preguntada: boolean }>();
const edicion = defineModel<EdicionDeLote>({ required: true });
const materia = computed(() => materiaDe(edicion.value, props.propuesta)!);
const unidad = computed(() => opcionDe(materia.value).unidadNombre);
const hay = computed(() => enBodegaDe(edicion.value, props.propuesta));
const queda = computed(() => quedaPoco(edicion.value, props.propuesta));
const sustitutos = computed(() =>
  materia.value.opciones.map((o) => ({ valor: o.articuloId, texto: o.articuloNombre })),
);

const usar = (cantidad: string): void =>
  void (edicion.value = conMateria(edicion.value, materia.value.renglonId, cantidad));
const poner = (fila: FilaDeLote): void =>
  void (edicion.value = conFilaCambiada(edicion.value, fila, materia.value.renglonId));
const elegir = (articuloId: string): void => poner(conArticulo(materia.value, articuloId));
const pregunta = computed(() => {
  const nombre = enFrase(opcionDe(materia.value).articuloNombre);
  return `¿${cuantos(unidad.value)} ${unidadEnPlural(unidad.value)} de ${nombre} usó?`;
});
const usarTodo = computed(() => `${losDe(unidad.value)} ${cifra(hay.value!)} ${unidadSegun(hay.value!, unidad.value)}`);
</script>

<template>
  <div class="space-y-2">
    <CampoSelector
      v-if="materia.opciones.length > 1"
      :model-value="materia.articuloId"
      etiqueta="¿Con qué se hizo?"
      :opciones="sustitutos"
      @update:model-value="elegir(String($event))"
    />
    <CampoTexto
      :model-value="edicion.preparada"
      :etiqueta="pregunta"
      modo-de-entrada="decimal"
      :error="error"
      @update:model-value="usar($event ?? '')"
    />
    <div v-if="hay && Number(hay) > 0" class="flex flex-wrap items-center gap-2 text-sm">
      <span class="text-tierra-600 dark:text-tierra-300"
        >Hay {{ cifra(hay) }} {{ unidadSegun(hay, unidad) }} en bodega</span
      >
      <BotonBase pequeno variante="secundario" @click="usar(hay)">Se acabó: usar {{ usarTodo }}</BotonBase>
    </div>
    <p v-else-if="hay" class="text-sm text-tierra-600 dark:text-tierra-300">No hay en esa bodega.</p>
    <p v-if="queda" class="flex gap-2 text-sm" role="status">
      <TriangleAlert class="size-4 shrink-0 text-trigo-500" aria-hidden="true" />
      Quedarían {{ cifra(queda) }} {{ unidadSegun(queda, unidad) }} en bodega. ¿Todavía {{ losDe(unidad) }} tiene?
    </p>
    <PerdidaDeIngrediente
      v-if="!preguntada && (conPerdida || Number(materia.perdida) > 0)"
      :model-value="materia"
      @update:model-value="poner($event!)"
    />
  </div>
</template>
