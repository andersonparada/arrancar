<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { opcionesDeClaseDeDocumento, type EdicionDeDocumento } from '../../composables/salidas/edicion-de-documento';

/** Agregar un papel que respalda una baja, una compra o una venta (el archivo llega con GAN-ARc). */
defineProps<{ errores: Record<string, string>; enviando: boolean; ayuda?: string }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDocumento>({ required: true });
const clases = opcionesDeClaseDeDocumento();
const hoy = hoyEnIso();
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Agregar un papel de respaldo" @cerrar="emit('cerrar')">
    <form id="form-documento-de-respaldo" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="ayuda" class="text-sm text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
      <CampoSelector
        v-model="edicion.clase"
        etiqueta="Qué papel es"
        :opciones="clases"
        requerido
        :error="errores.clase"
      />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.numero"
          etiqueta="Número del papel"
          requerido
          sin-correccion
          :longitud-maxima="60"
          :error="errores.numero"
        />
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha del papel"
          tipo="date"
          :maximo="hoy"
          requerido
          :error="errores.fecha"
        />
      </div>
      <CampoTexto
        v-model="edicion.emitidoPor"
        etiqueta="Quién lo emitió"
        requerido
        :longitud-maxima="120"
        ayuda="El notario, el veterinario, la autoridad…"
        :error="errores.emitidoPor"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-documento-de-respaldo" :cargando="enviando">Agregar el papel</BotonBase>
    </template>
  </VentanaModal>
</template>
