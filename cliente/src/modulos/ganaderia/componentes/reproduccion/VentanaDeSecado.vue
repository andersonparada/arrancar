<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeSecado } from '../../composables/reproduccion/edicion-de-secado-y-destete';

/** Secar a una hembra: cierra su lactancia desde el día elegido. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeSecado>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Secar${edicion.hembra ? ` · ${edicion.hembra.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-secado" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Al secarla se cierra su lactancia: desde ese día ya no se cuenta como vaca en ordeño.
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Día del secado"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-secado" :cargando="enviando">Secar</BotonBase>
    </template>
  </VentanaModal>
</template>
