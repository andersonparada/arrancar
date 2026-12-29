<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { OPCIONES_DE_CLASE } from '../composables/edicion-del-emisor';
import type { NuevaResolucion } from '../servicios/emisor.api';

defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const alta = defineModel<{ abierta: boolean; datos: NuevaResolucion }>({ required: true });
const emit = defineEmits<{ guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="alta.abierta" titulo="Nueva resolución" @cerrar="alta.abierta = false">
    <form class="flex flex-col gap-4" @submit.prevent="emit('guardar')">
      <CampoSelector v-model="alta.datos.clase" etiqueta="Clase" :opciones="OPCIONES_DE_CLASE" :error="errores.clase" />
      <CampoTexto v-model="alta.datos.numero" etiqueta="Número" :error="errores.numero" requerido />
      <CampoTexto v-model="alta.datos.fecha" etiqueta="Fecha" tipo="date" :error="errores.fecha" requerido />
      <CampoTexto
        v-model="alta.datos.vigenteDesde"
        etiqueta="Rige desde"
        tipo="date"
        :error="errores.vigenteDesde"
        requerido
      />
      <CampoTexto
        v-model="alta.datos.vigenteHasta"
        etiqueta="Rige hasta"
        tipo="date"
        ayuda="Déjelo vacío si no vence."
        :error="errores.vigenteHasta"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="alta.abierta = false">Cancelar</BotonBase>
      <BotonBase :cargando="enviando" @click="emit('guardar')">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
