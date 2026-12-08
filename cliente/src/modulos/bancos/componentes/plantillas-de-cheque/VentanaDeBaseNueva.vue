<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeBase } from '../../composables/plantillas-de-cheque/edicion-de-version';
import { LIMITES } from '../../composables/plantillas-de-cheque/historia-de-plantillas';
import type { PlantillaDeSoporte } from '../../servicios/tipos-de-plantillas-de-soporte';

/** Una base nueva: clave (no se puede cambiar después), nombre, descripción y la base de la que copia sus medidas. */
const props = defineProps<{ errores: Record<string, string>; enviando: boolean; bases: PlantillaDeSoporte[] }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeBase>({ required: true });
const opciones = computed(() => props.bases.map((base) => ({ valor: base.clave, texto: base.ultima.nombre })));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Nueva base de cheque" @cerrar="emit('cerrar')">
    <form id="form-base-nueva" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.clave"
        etiqueta="Clave"
        requerido
        sin-correccion
        :longitud-maxima="40"
        ayuda="Minúsculas, dígitos y «_», por ejemplo cheque_banco_x. No se puede cambiar después."
        :error="errores.clave"
      />
      <CampoTexto
        v-model="edicion.nombre"
        etiqueta="Nombre"
        requerido
        :longitud-maxima="LIMITES.nombre"
        :error="errores.nombre"
      />
      <CampoTexto
        v-model="edicion.descripcion"
        etiqueta="Descripción"
        multilinea
        requerido
        :longitud-maxima="LIMITES.descripcion"
        :error="errores.descripcion"
      />
      <CampoSelector
        v-model="edicion.copiaDe"
        etiqueta="Copiar las medidas de"
        requerido
        :opciones="opciones"
        :error="errores.copiaDe"
      />
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        La base nace con la versión 1. Para cambiar sus medidas, ábrala y publique una versión nueva.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-base-nueva" :cargando="enviando">Crear base</BotonBase>
    </template>
  </VentanaModal>
</template>
