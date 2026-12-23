<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  AVISO_DE_COSTO_CERO,
  TEXTO_DE_NO_ADMITIDAS,
  type EdicionSinFactura,
} from '../../composables/ajustes/factura-del-faltante';
import { AYUDA_DE_MOTIVO, AYUDA_DE_OTRA_PERSONA } from '../../composables/ajustes/textos-de-ajuste';
import type { LineaDeAjuste } from '../../servicios/ajustes.api';
import LineasDeFaltanteElegibles from './LineasDeFaltanteElegibles.vue';

/** Indicar, con motivo, que unos faltantes no se facturan; solo ofrece los que el servidor admite. */
const props = defineProps<{ lineas: LineaDeAjuste[]; errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionSinFactura>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const elegidas = computed(() => props.lineas.filter((linea) => edicion.value.lineas.includes(linea.id)));
const conCostoCero = computed(() => elegidas.value.some((linea) => linea.costoPorFacturar === '0.00'));
const reemplaza = computed(() => elegidas.value.some((linea) => linea.factura.estado === 'anotada'));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="No se factura" ancha @cerrar="emit('cerrar')">
    <form id="form-sin-factura" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">{{ TEXTO_DE_NO_ADMITIDAS }}</p>
      <LineasDeFaltanteElegibles v-model="edicion.lineas" :lineas="lineas" :error="errores.lineas" />
      <ul
        v-if="conCostoCero || reemplaza"
        role="status"
        class="space-y-1 rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20"
      >
        <li v-if="conCostoCero">{{ AVISO_DE_COSTO_CERO }}</li>
        <li v-if="reemplaza">La factura anotada se reemplaza por «No se factura».</li>
      </ul>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        contar
        :longitud-maxima="300"
        :ayuda="AYUDA_DE_MOTIVO"
        :error="errores.motivo"
      />
      <p class="text-xs text-tierra-500">{{ AYUDA_DE_OTRA_PERSONA }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" :disabled="enviando" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-sin-factura" :cargando="enviando">Indicar que no se factura</BotonBase>
    </template>
  </VentanaModal>
</template>
