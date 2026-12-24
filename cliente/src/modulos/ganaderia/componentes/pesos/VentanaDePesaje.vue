<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import { errorDeCondicionCorporal, errorDePeso, type EdicionDePesaje } from '../../composables/pesos/edicion-de-pesaje';
import SelectorDeMetodo from './SelectorDeMetodo.vue';

/** Pesar un animal o corregir un pesaje suyo. El peso se escribe en la unidad de la empresa. */
defineProps<{ errores: Record<string, string>; enviando: boolean; unidad: UnidadDePeso }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePesaje>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir pesaje' : 'Pesar al animal'"
    @cerrar="emit('cerrar')"
  >
    <form id="form-pesaje" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.peso"
        :etiqueta="`Peso (${unidad})`"
        :revisar="errorDePeso"
        modo-de-entrada="decimal"
        sin-correccion
        requerido
        :error="errores.pesoKg"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <SelectorDeMetodo v-model="edicion.metodo" nombre="metodo-de-pesaje" />
      <CampoTexto
        v-model="edicion.condicionCorporal"
        etiqueta="Condición corporal"
        :revisar="errorDeCondicionCorporal"
        ayuda="Opcional: de 1 (muy flaco) a 5 (muy gordo), con un decimal."
        modo-de-entrada="decimal"
        sin-correccion
        :error="errores.condicionCorporal"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-pesaje" :cargando="enviando">{{
        edicion.id ? 'Guardar' : 'Registrar peso'
      }}</BotonBase>
    </template>
  </VentanaModal>
</template>
