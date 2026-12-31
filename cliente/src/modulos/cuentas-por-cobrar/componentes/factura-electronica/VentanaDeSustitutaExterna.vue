<script setup lang="ts">
import { ref, watch } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { SUSTITUTA_VACIA, type SustitutaEscrita } from '../../composables/factura-electronica/rechazada';

/** La sustituta emitida en el portal, en otro certificador o sin pasar por aquí: se copia tal como salió. */
const props = defineProps<{ abierta: boolean; enviando: boolean; errores: Record<string, string> }>();
const emit = defineEmits<{ registrar: [datos: SustitutaEscrita]; cerrar: [] }>();
const datos = ref<SustitutaEscrita>({ ...SUSTITUTA_VACIA });

watch(
  () => props.abierta,
  () => (datos.value = { ...SUSTITUTA_VACIA }),
);
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Registrar la sustituta hecha por fuera" @cerrar="emit('cerrar')">
    <form id="formulario-de-sustituta" class="space-y-4" novalidate @submit.prevent="emit('registrar', datos)">
      <p class="text-sm">
        Copie los datos de la factura que sustituye a la rechazada. La venta, el cobro y la entrega no cambian, y el IVA
        no se suma otra vez.
      </p>
      <CampoTexto v-model="datos.serie" etiqueta="Serie" :error="errores.serie" requerido />
      <CampoTexto v-model="datos.numero" etiqueta="Número" :error="errores.numero" requerido />
      <CampoTexto v-model="datos.autorizacion" etiqueta="Autorización" :error="errores.autorizacion" requerido />
      <CampoTexto
        v-model="datos.fechaDeEmision"
        etiqueta="Fecha de emisión"
        tipo="date"
        :error="errores.fechaDeEmision"
        requerido
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="formulario-de-sustituta" :cargando="enviando">Registrar la sustituta</BotonBase>
    </template>
  </VentanaModal>
</template>
