<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeDestete } from '../../composables/reproduccion/edicion-de-secado-y-destete';
import SelectorDeMetodo from '../pesos/SelectorDeMetodo.vue';

/** Destetar a una cría: pasa a la categoría de destete y, si se pesa, el peso queda como peso al destete. */
defineProps<{ errores: Record<string, string>; enviando: boolean; unidad: UnidadDePeso }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDestete>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Destetar${edicion.animal ? ` · ${edicion.animal.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-destete" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Día del destete"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.peso"
        :etiqueta="`Peso al destete (${unidad}, opcional)`"
        ayuda="Si lo pesó hoy, escríbalo: queda en sus pesos como peso al destete."
        modo-de-entrada="decimal"
        sin-correccion
        :error="errores.pesoKg"
      />
      <SelectorDeMetodo v-if="edicion.peso.trim()" v-model="edicion.metodo" nombre="metodo-del-destete" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-destete" :cargando="enviando">Destetar</BotonBase>
    </template>
  </VentanaModal>
</template>
