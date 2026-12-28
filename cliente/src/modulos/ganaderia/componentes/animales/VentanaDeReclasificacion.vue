<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeReclasificacion } from '../../composables/animales/edicion-de-cambios';
import {
  categoriasPara,
  MOTIVOS_DE_RECLASIFICACION,
  propositosPara,
  nombreDeCategoria,
} from '../../composables/animales/textos-de-animales';
import type { FichaDeAnimal } from '../../servicios/animales.api';

/** Cambiar la categoría y el propósito del animal desde una fecha; el cambio queda en su línea de tiempo. */
const props = defineProps<{ animal: FichaDeAnimal; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeReclasificacion>({ required: true });

const categorias = computed(() => [
  { valor: null as string | null, texto: 'Elija una opción' },
  ...categoriasPara(props.animal.especie, props.animal.sexo).map((valor) => ({
    valor: valor as string | null,
    texto: nombreDeCategoria(valor),
  })),
]);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Cambiar la categoría" @cerrar="emit('cerrar')">
    <form id="form-reclasificacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Hoy es {{ nombreDeCategoria(animal.categoria) }}. El cambio rige desde la fecha que elija y queda en la línea de
        tiempo.
      </p>
      <CampoSelector
        v-model="edicion.categoria"
        etiqueta="Categoría nueva"
        :opciones="categorias"
        requerido
        :error="errores.categoria"
      />
      <CampoSelector
        v-model="edicion.proposito"
        etiqueta="Propósito"
        :opciones="opcionesDeLista(propositosPara(animal.especie, animal.proposito), false)"
        :error="errores.proposito"
      />
      <CampoSelector
        v-model="edicion.motivo"
        etiqueta="Motivo"
        :opciones="opcionesDeLista(MOTIVOS_DE_RECLASIFICACION, false)"
        :error="errores.motivo"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Desde"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-reclasificacion" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
