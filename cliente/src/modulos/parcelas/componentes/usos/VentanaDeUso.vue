<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_USO, resumenDelCambio, type EdicionDeUso } from '../../composables/usos/edicion-de-uso';
import type { UsoDeLaParcela } from '../../servicios/usos.api';

/** El cambio de uso de la parcela: dice antes de guardar qué pasará con el uso vigente. */
const props = defineProps<{ errores: Record<string, string>; enviando: boolean; vigente: UsoDeLaParcela | null }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeUso>({ required: true });

const resumen = computed(() => resumenDelCambio(props.vigente, edicion.value, formatearFecha));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Cambiar uso" ancha @cerrar="emit('cerrar')">
    <form id="form-uso" class="space-y-4" @submit.prevent="emit('guardar')">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoSelector
          v-model="edicion.uso"
          etiqueta="Uso"
          :opciones="opcionesDeLista(OPCIONES_DE_USO, false)"
          requerido
          texto-vacio="Elija el uso"
          :error="errores.uso"
        />
        <CampoTexto v-model="edicion.desde" etiqueta="Desde" tipo="date" requerido :error="errores.desde" />
      </div>
      <CampoTexto
        v-model="edicion.detalle"
        etiqueta="Detalle del uso"
        :requerido="edicion.uso === 'otro'"
        ayuda="Opcional. Por ejemplo: Café, Pasto estrella, Pino. Obligatorio si el uso es «Otro»."
        :longitud-maxima="120"
        :error="errores.detalle"
      />
      <CampoTexto
        v-model="edicion.hasta"
        etiqueta="Hasta (solo si ya terminó)"
        tipo="date"
        ayuda="Déjelo vacío si el uso sigue vigente. Llénelo solo para anotar un período del pasado."
        :error="errores.hasta"
      />
      <CampoTexto
        v-model="edicion.licenciaInab"
        etiqueta="Licencia del INAB"
        :longitud-maxima="60"
        ayuda="Si el cambio sale de un bosque, anote aquí el número de la licencia."
        :error="errores.licenciaInab"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
      <p
        v-if="resumen"
        class="rounded-lg bg-campo-50 p-3 text-sm text-campo-900 dark:bg-campo-950 dark:text-campo-200"
        role="status"
      >
        {{ resumen }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-uso" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
