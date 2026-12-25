<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDePresentacion } from '../../composables/declaraciones/edicion-de-declaracion';
import type { Declaracion } from '../../servicios/declaraciones.tipos';
import CamposDeLaBoleta from './CamposDeLaBoleta.vue';

/** Marcar la declaración como presentada: la presentación se hace en el portal del IGSS y aquí se anota el número. */
defineProps<{
  titulo: string;
  declaracion: Declaracion;
  errores: Record<string, string>;
  enviando: boolean;
  hoy: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDePresentacion>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-presentacion" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        Presente primero la planilla en el portal del IGSS y anote aquí el número que le dio.
      </p>
      <CampoTexto
        v-model="edicion.numeroDePlanillaIgss"
        etiqueta="Número de la planilla del IGSS"
        requerido
        sin-correccion
        :longitud-maxima="30"
        :error="errores.numeroDePlanillaIgss"
      />
      <CamposDeLaBoleta v-model="edicion" :declaracion="declaracion" :errores="errores" />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha de presentación"
        tipo="date"
        :maximo="hoy"
        :error="errores.fecha"
        ayuda="Si la deja vacía, es hoy."
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="300"
        :error="errores.observaciones"
        ayuda="Opcional."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-presentacion" :cargando="enviando">Marcar como presentada</BotonBase>
    </template>
  </VentanaModal>
</template>
