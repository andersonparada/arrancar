<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeFiestaLocal } from '../../composables/fiestas-locales/edicion-de-fiesta-local';
import { VENTANAS_PLANILLA } from '../../textos';
import CamposDeFiestaLocal from './CamposDeFiestaLocal.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  localidades: OpcionDeRegistro[];
  puedeElegirLocalidad: boolean;
  aviso: string | null;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeFiestaLocal>({ required: true });
const ventana = VENTANAS_PLANILLA.fiestasLocales;
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? ventana.editar : ventana.nueva"
    @cerrar="emit('cerrar')"
  >
    <form id="form-fiesta-local" @submit.prevent="emit('guardar')">
      <CamposDeFiestaLocal
        v-model="edicion"
        :errores="errores"
        :localidades="localidades"
        :puede-elegir-localidad="puedeElegirLocalidad"
        :aviso="aviso"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-fiesta-local" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
