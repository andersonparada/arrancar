<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { usarSanidadDelLote } from '../../composables/cabezas/usar-sanidad-del-lote';
import type { Lote } from '../../servicios/lotes.api';
import AvisoDeRetiro from '../sanidad/AvisoDeRetiro.vue';
import ListaDeAplicaciones from '../sanidad/ListaDeAplicaciones.vue';
import VentanaDeAnulacionDeAplicacion from '../sanidad/VentanaDeAnulacionDeAplicacion.vue';

/**
 * En la ficha de un lote por cabezas: si está en retiro y sus aplicaciones, para corregir la mal anotada. Si no se
 * pudo leer, lo dice: callar haría creer que el lote no está en retiro.
 */
const props = defineProps<{ lote: Lote }>();
const s = usarSanidadDelLote(() => props.lote);
const { sanidad, cargando, fallo, anulando, motivo } = s;
defineExpose({ cargar: s.cargar });
</script>

<template>
  <TarjetaBase v-if="fallo" role="alert" class="space-y-3">
    <p class="text-sm text-red-700 dark:text-red-400">
      No se pudo leer si este lote está en retiro. No venda ni consuma sus cabezas hasta comprobarlo.
    </p>
    <BotonBase variante="secundario" :cargando="cargando" @click="s.cargar">Leer otra vez</BotonBase>
  </TarjetaBase>
  <div
    v-else-if="
      sanidad.aplicaciones.length ||
      sanidad.retiroDeCarneHasta ||
      sanidad.retiroDeLecheHasta ||
      sanidad.retiroDeHuevosHasta
    "
    class="space-y-4"
  >
    <AvisoDeRetiro
      :carne="sanidad.retiroDeCarneHasta"
      :leche="sanidad.retiroDeLecheHasta"
      :huevos="sanidad.retiroDeHuevosHasta"
    />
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
