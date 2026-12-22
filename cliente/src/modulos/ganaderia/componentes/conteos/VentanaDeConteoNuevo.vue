<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_ALCANCE } from '../../composables/conteos/alcance-de-conteo';
import type { EdicionDeConteo } from '../../composables/conteos/edicion-de-conteo';

/** Abrir un conteo: finca, fecha y quién cuenta. Lo contado se anota después, en la ficha o en la Manga. */
defineProps<{
  abierta: boolean;
  fincas: OpcionDeRegistro[];
  errores: Record<string, string>;
  enviando: boolean;
  falta: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeConteo>({ required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Abrir un conteo" @cerrar="emit('cerrar')">
    <form id="form-conteo-nuevo" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Finca que se cuenta"
        :opciones="fincas"
        requerido
        :error="errores.localidadId"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del conteo"
        tipo="date"
        requerido
        :error="errores.fecha"
        ayuda="El conteo se compara con las cabezas que el sistema tenía al final de ese día."
      />
      <CampoSelector
        v-model="edicion.alcance"
        etiqueta="Cómo se cuenta"
        :opciones="OPCIONES_DE_ALCANCE"
        requerido
        :error="errores.alcance"
        ayuda="Por potrero, el ganado que no está en ninguno se cuenta como «Sin potrero». Se puede cambiar mientras esté abierto."
      />
      <CampoTexto v-model="edicion.responsable" etiqueta="Quién cuenta" requerido :error="errores.responsable" />
      <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
      <p v-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-conteo-nuevo" :cargando="enviando" :deshabilitado="!!falta">
        Abrir el conteo
      </BotonBase>
    </template>
  </VentanaModal>
</template>
