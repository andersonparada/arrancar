<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDePaso } from '../../composables/cabezas/edicion-de-movimientos';

/** Pasar cabezas a otro lote de la misma finca, o a otra categoría. */
defineProps<{
  abierta: boolean;
  errores: Record<string, string>;
  enviando: boolean;
  categorias: { valor: string; texto: string }[];
  categoriasDeDestino: { valor: string; texto: string }[];
  destinos: { valor: string | null; texto: string }[];
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePaso>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Pasar cabezas" @cerrar="emit('cerrar')">
    <form id="form-paso-de-cabezas" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector
        v-model="edicion.categoria"
        etiqueta="Cuáles pasan"
        :opciones="categorias"
        requerido
        :error="errores.categoria"
      />
      <CampoTexto
        v-model="edicion.cabezas"
        etiqueta="Cabezas"
        modo-de-entrada="numeric"
        autocompletar="off"
        requerido
        :error="errores.cabezas"
      />
      <CampoSelector
        v-model="edicion.loteDestinoId"
        etiqueta="A qué lote"
        :opciones="destinos"
        requerido
        :error="errores.loteDestinoId"
      />
      <CampoSelector
        v-model="edicion.categoriaDestino"
        etiqueta="Pasan a ser"
        :opciones="[{ valor: null, texto: 'Lo mismo' }, ...categoriasDeDestino]"
        :error="errores.categoriaDestino"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Día"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Las cabezas se llevan el retiro de carne del lote. Un producto anotado el mismo día del paso también viaja con
        ellas. Si trató el lote en tandas en días distintos, aplique antes al lote completo o revise el retiro del lote
        de destino: el sistema no distingue cuáles cabezas son.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-paso-de-cabezas" :cargando="enviando">Pasar cabezas</BotonBase>
    </template>
  </VentanaModal>
</template>
