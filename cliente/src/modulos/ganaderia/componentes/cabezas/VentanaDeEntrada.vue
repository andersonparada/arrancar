<script setup lang="ts">
import { computed, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import {
  admiteNacimiento,
  opcionesDeEntrada,
  type EdicionDeEntrada,
} from '../../composables/cabezas/edicion-de-movimientos';

/** Cabezas que entran sin compra: las que ya estaban, las que nacieron o las que entregó un tercero. */
defineProps<{
  abierta: boolean;
  errores: Record<string, string>;
  enviando: boolean;
  categorias: { valor: string; texto: string }[];
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeEntrada>({ required: true });

const tipos = computed(() => opcionesDeEntrada(edicion.value.categoria));

// Si al cambiar de categoría deja de poder haber nacido, el motivo se vuelve a elegir.
watch(
  () => edicion.value.categoria,
  (categoria) => {
    if (edicion.value.tipo === 'nacimiento' && !admiteNacimiento(categoria)) edicion.value.tipo = null;
  },
);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Anotar entrada" @cerrar="emit('cerrar')">
    <form id="form-entrada-de-cabezas" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector
        v-model="edicion.categoria"
        etiqueta="Qué son"
        :opciones="categorias"
        requerido
        :error="errores.categoria"
      />
      <CampoSelector
        v-model="edicion.tipo"
        etiqueta="Por qué entran"
        :opciones="tipos"
        ayuda="Para cargar lo que ya tiene al empezar a usar el sistema, elija «Inventario inicial»."
        requerido
        :error="errores.tipo"
      />
      <CampoTexto
        v-model="edicion.cabezas"
        etiqueta="Cabezas"
        modo-de-entrada="numeric"
        autocompletar="off"
        requerido
        :error="errores.cabezas"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Día"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.detalle"
        :etiqueta="edicion.tipo === 'otra_alta' ? 'De dónde salen' : 'Detalle (opcional)'"
        :requerido="edicion.tipo === 'otra_alta'"
        :longitud-maxima="300"
        :error="errores.detalle"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-entrada-de-cabezas" :cargando="enviando">Anotar la entrada</BotonBase>
    </template>
  </VentanaModal>
</template>
