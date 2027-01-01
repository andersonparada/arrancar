<script setup lang="ts">
import { computed } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeRenglonLlegado } from '../../composables/por-facturar/edicion-de-me-llego';
import LoteDelRenglon from './LoteDelRenglon.vue';
import PrecioDelRenglon from './PrecioDelRenglon.vue';

/** Un producto que llegó: cuál y cuánto; el precio va aparte y es opcional. */
const props = defineProps<{
  indice: number;
  errores: Record<string, string>;
  articulos: OpcionDeRegistro[];
  unidades: OpcionDeRegistro[];
  lotes: OpcionDeRegistro[];
  llevaLotes: boolean;
  pideVencimiento: boolean;
  combustibles: OpcionDeRegistro[];
  verCostos: boolean;
  sePuedeQuitar: boolean;
}>();
const emit = defineEmits<{ elegirArticulo: [id: string | null]; quitar: [] }>();
const renglon = defineModel<EdicionDeRenglonLlegado>({ required: true });
const error = computed(() => (campo: string) => props.errores[`renglones.${props.indice}.${campo}`]);

function alElegir(elegido: string | null | undefined): void {
  const id = elegido ?? null;
  Object.assign(renglon.value, { articuloId: id, unidadId: null, loteId: null, conLoteNuevo: false });
  emit('elegirArticulo', id);
}
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="sr-only">Producto {{ indice + 1 }}</legend>
    <CampoSelector
      :model-value="renglon.articuloId"
      etiqueta="Producto"
      :opciones="articulos"
      requerido
      :error="error('articuloId')"
      @update:model-value="alElegir"
    />
    <div class="grid grid-cols-2 gap-3">
      <CampoTexto
        v-model="renglon.cantidad"
        etiqueta="Cantidad"
        modo-de-entrada="decimal"
        requerido
        :error="error('cantidad')"
      />
      <CampoSelector v-model="renglon.unidadId" etiqueta="Unidad" :opciones="unidades" :error="error('unidadId')" />
    </div>
    <LoteDelRenglon
      v-if="llevaLotes"
      v-model="renglon"
      :lotes="lotes"
      :pide-vencimiento="pideVencimiento"
      :errores="{ lote: error('loteId'), codigo: error('loteCodigo'), vence: error('loteVencimiento') }"
    />
    <DetallePlegable v-if="verCostos" class="rounded-lg" :abrir="!!(error('monto') || error('galones'))">
      <summary class="min-h-11 cursor-pointer py-2 text-sm font-medium">Precio del vale (opcional)</summary>
      <PrecioDelRenglon
        v-model="renglon"
        :combustibles="combustibles"
        :error-de-monto="error('monto')"
        :error-de-galones="error('galones')"
      />
    </DetallePlegable>
    <div v-if="sePuedeQuitar" class="flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="emit('quitar')">Quitar producto</BotonBase>
    </div>
  </fieldset>
</template>
