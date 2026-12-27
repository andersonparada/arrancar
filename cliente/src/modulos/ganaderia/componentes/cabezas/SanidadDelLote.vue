<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSanidadDelLote } from '../../composables/cabezas/usar-sanidad-del-lote';
import type { Lote } from '../../servicios/lotes.api';
import AvisoDeRetiro from '../sanidad/AvisoDeRetiro.vue';
import ListaDeAplicaciones from '../sanidad/ListaDeAplicaciones.vue';
import VentanaDeAnulacionDeAplicacion from '../sanidad/VentanaDeAnulacionDeAplicacion.vue';

/** En la ficha de un lote por cabezas: si está en retiro y sus aplicaciones, para corregir la mal anotada. */
const props = defineProps<{ lote: Lote }>();
const s = usarSanidadDelLote(() => props.lote);
const { sanidad, anulando, motivo } = s;
defineExpose({ cargar: s.cargar });
</script>

<template>
  <div v-if="sanidad.aplicaciones.length || sanidad.retiroDeCarneHasta || sanidad.retiroDeLecheHasta" class="space-y-4">
    <AvisoDeRetiro :carne="sanidad.retiroDeCarneHasta" :leche="sanidad.retiroDeLecheHasta" />
    <TarjetaBase v-if="sanidad.aplicaciones.length">
      <h2 class="mb-2 font-semibold">Aplicaciones del lote</h2>
      <ListaDeAplicaciones
        class="max-h-72 overflow-y-auto"
        :aplicaciones="sanidad.aplicaciones"
        @anular="s.pedirAnulacion"
        @eliminar="s.eliminar"
      />
    </TarjetaBase>
    <VentanaDeAnulacionDeAplicacion
      v-model="motivo"
      :aplicacion="anulando"
      :errores="s.erroresDeAnulacion.value"
      :enviando="s.enviandoAnulacion.value"
      @cerrar="anulando = null"
      @guardar="s.anular"
    />
  </div>
</template>
