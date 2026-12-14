<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeSuministro } from '../../composables/suministros/edicion-de-suministro';

/**
 * Dar alimento a un lote: lote, fecha, bodega y, de lo que hay en esa bodega, el alimento y la cantidad. Antes de
 * guardar dice con una frase qué va a pasar. Los kilos totales son opcionales y alimentan la conversión alimenticia.
 */
const props = defineProps<{
  lotes: OpcionDeRegistro[];
  bodegas: OpcionDeRegistro[];
  alimentos: OpcionDeRegistro[];
  resumen: string;
  /** Sin permiso de ver bodegas o existencias no hay de dónde elegir: se explica en vez de dejar la ventana vacía. */
  puedeElegir: boolean;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeSuministro>({ required: true });
const sinBodegas = computed(() => props.puedeElegir && props.bodegas.length <= 1);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Dar alimento a un lote" @cerrar="emit('cerrar')">
    <p v-if="!puedeElegir" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Para dar alimento necesita poder ver las bodegas y sus existencias de Inventarios. Pida el permiso al
      administrador.
    </p>
    <form v-else id="form-suministro" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector v-model="edicion.loteId" etiqueta="Lote" :opciones="lotes" requerido :error="errores.loteId" />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <CampoSelector
        v-model="edicion.bodegaId"
        etiqueta="Bodega de la que sale"
        :opciones="bodegas"
        requerido
        :error="errores.bodegaId"
      />
      <p v-if="sinBodegas" class="-mt-2 text-sm text-tierra-600 dark:text-tierra-300" role="status">
        No hay bodegas activas para usted. Pida al administrador de Inventarios que se la asigne.
      </p>
      <CampoSelector
        v-if="edicion.bodegaId"
        v-model="edicion.existencia"
        etiqueta="Alimento"
        :opciones="alimentos"
        requerido
        :error="errores.existencia"
      />
      <p
        v-if="edicion.bodegaId && alimentos.length <= 1"
        class="-mt-2 text-sm text-tierra-600 dark:text-tierra-300"
        role="status"
      >
        Esta bodega no tiene existencias. Registre la compra o la entrada en Inventarios primero.
      </p>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.cantidad"
          etiqueta="Cantidad (en la unidad del alimento)"
          modo-de-entrada="decimal"
          sin-correccion
          requerido
          :error="errores.cantidad"
        />
        <CampoTexto
          v-model="edicion.kilos"
          etiqueta="Kilos en total (opcional)"
          modo-de-entrada="decimal"
          sin-correccion
          ayuda="Si el alimento viene en sacos, escriba el peso total dado."
          :error="errores.kilos"
        />
      </div>
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        :longitud-maxima="300"
        :error="errores.observaciones"
      />
      <p v-if="resumen" class="rounded-lg bg-trigo-50 p-3 text-sm dark:bg-tierra-800" role="status">{{ resumen }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="puedeElegir" tipo="submit" form="form-suministro" :cargando="enviando">
        Registrar alimento
      </BotonBase>
    </template>
  </VentanaModal>
</template>
