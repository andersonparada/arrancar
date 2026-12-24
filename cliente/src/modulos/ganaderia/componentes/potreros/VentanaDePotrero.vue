<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDePotrero } from '../../composables/potreros/edicion-de-potrero';

/**
 * Los datos ganaderos del potrero. El nombre, la finca y la superficie son de la parcela y se cambian en Parcelas;
 * aquí solo se anota para qué sirve (pasto, agua, capacidad y descanso).
 */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePotrero>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="`Potrero ${edicion.nombre}`" @cerrar="emit('cerrar')">
    <form id="form-potrero" class="grid grid-cols-1 gap-4 sm:grid-cols-2" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.tipoDePasto"
        etiqueta="Tipo de pasto"
        :longitud-maxima="80"
        :error="errores.tipoDePasto"
      />
      <CampoTexto
        v-model="edicion.fuenteDeAgua"
        etiqueta="Fuente de agua"
        :longitud-maxima="80"
        :error="errores.fuenteDeAgua"
      />
      <CampoNumero
        v-model="edicion.capacidadUa"
        etiqueta="Capacidad (unidades animal)"
        paso="any"
        modo-de-entrada="decimal"
        ayuda="Cuántas unidades animal aguanta el potrero a la vez."
        :error="errores.capacidadUa"
      />
      <CampoNumero
        v-model="edicion.diasDeDescanso"
        etiqueta="Días de descanso"
        modo-de-entrada="numeric"
        ayuda="Entre 1 y 365."
        :error="errores.diasDeDescanso"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        class="sm:col-span-2"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        :error="errores.observaciones"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-potrero" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
