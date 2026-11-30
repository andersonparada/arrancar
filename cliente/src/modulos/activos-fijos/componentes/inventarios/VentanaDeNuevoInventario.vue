<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeInventario } from '../../composables/inventarios/edicion-de-inventario';

/** Abrir un inventario físico: dónde se cuenta y quiénes cuentan. Solo uno en curso por localidad. */
defineProps<{ opcionesDeLocalidad: OpcionDeRegistro[]; enviando: boolean; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeInventario>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Abrir inventario físico" @cerrar="emit('cerrar')">
    <form id="form-de-inventario" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Dónde se cuenta"
        :opciones="opcionesDeLocalidad"
        :error="errores.localidadId"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        La lista se arma ahora con los activos de ese lugar que no están dados de baja; lo que se compre o traslade
        después no entra a esta lista.
      </p>
      <CampoTexto
        v-model="edicion.participantes"
        etiqueta="Quiénes cuentan"
        requerido
        :longitud-maxima="500"
        contar
        ayuda="Salen en el acta para la firma."
        :error="errores.participantes"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        contar
        :error="errores.observaciones"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-inventario" :cargando="enviando">Abrir inventario</BotonBase>
    </template>
  </VentanaModal>
</template>
