<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';
import type { EdicionDeRecepcion } from '../../composables/traslados/edicion-de-traslado';

/** Recibir un traslado: dice qué pasará (entra completo al destino) y pide la fecha y una nota opcional. */
defineProps<{
  titulo: string;
  resumen: string;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeRecepcion>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-de-recepcion" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">{{ resumen }}</p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha de recepción"
        tipo="date"
        requerido
        ayuda="No puede ser anterior a la fecha en que salió."
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        :error="errores.observaciones"
      />
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-recepcion" :cargando="enviando">Recibir</BotonBase>
    </template>
  </VentanaModal>
</template>
