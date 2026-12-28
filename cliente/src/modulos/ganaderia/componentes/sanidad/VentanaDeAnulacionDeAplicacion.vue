<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { retiroAlAnular } from '../../composables/sanidad/textos-de-anulacion';
import type { Aplicacion } from '../../servicios/aplicaciones.api';

/** Anular una aplicación que descargó inventario o dejó retiro de huevos: pide el motivo y explica que queda en la historia. */
defineProps<{ aplicacion: Aplicacion | null; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const motivo = defineModel<string>({ required: true });
</script>

<template>
  <VentanaModal :abierta="!!aplicacion" titulo="Anular la aplicación" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-aplicacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="aplicacion" class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ aplicacion.productoNombre }} del {{ formatearFecha(aplicacion.fecha) }}.
        <template v-if="aplicacion.documentoDeInventarioId">
          Esta aplicación descargó inventario: no se borra, se anula, y la salida de bodega se anula con ella.
        </template>
        <template v-else>Esta aplicación dejó retiro de huevos: no se borra, se anula.</template>
        {{ retiroAlAnular(aplicacion) }}
      </p>
      <CampoTexto
        v-model="motivo"
        etiqueta="Motivo de la anulación"
        multilinea
        requerido
        :longitud-maxima="300"
        ayuda="De 5 a 300 letras. Por ejemplo: se aplicó al animal equivocado."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-anulacion-de-aplicacion" variante="peligro" :cargando="enviando">
        Anular aplicación
      </BotonBase>
    </template>
  </VentanaModal>
</template>
