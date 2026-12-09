<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeContrasena } from '../composables/reglas-de-acciones';

/** Anotar la contraseña que el cliente entregó con una o varias facturas; el resumen dice qué va a pasar. */
defineProps<{ resumen: string; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeContrasena>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Contraseña del cliente" @cerrar="emit('cerrar')">
    <form id="form-contrasena" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">{{ resumen }}</p>
      <CampoTexto v-model="edicion.numero" etiqueta="Número de la contraseña" requerido :error="errores.numero" />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha de la contraseña"
        tipo="date"
        requerido
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.fechaProbableDePago"
        etiqueta="Fecha probable de pago"
        tipo="date"
        ayuda="Opcional: cuándo dijo el cliente que pagará."
        :error="errores.fechaProbableDePago"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-contrasena" :cargando="enviando">Anotar contraseña</BotonBase>
    </template>
  </VentanaModal>
</template>
