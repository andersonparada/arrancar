<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  solicitudDe,
  textoDelBoton,
  type SeleccionDeLabores,
} from '../../composables/tipos-de-labor/seleccion-de-labores';
import ListaDeLaboresSugeridas from './ListaDeLaboresSugeridas.vue';

const props = defineProps<{ puedeEditar: boolean; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; agregar: [] }>();
const seleccion = defineModel<SeleccionDeLabores>({ required: true });
const solicitud = computed(() => solicitudDe(seleccion.value, props.puedeEditar));
const nada = computed(() => !solicitud.value.labores.length && !solicitud.value.unidades.length);
</script>

<template>
  <VentanaModal
    :abierta="seleccion.abierta"
    :titulo="`Agregar las labores de ${seleccion.lista.nombre.toLowerCase()}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-labores-sugeridas" @submit.prevent="emit('agregar')">
      <ListaDeLaboresSugeridas v-model="seleccion.marcadas" :lista="seleccion.lista" :puede-editar="puedeEditar" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-labores-sugeridas" :cargando="enviando" :deshabilitado="nada">
        {{ textoDelBoton(solicitud) }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
