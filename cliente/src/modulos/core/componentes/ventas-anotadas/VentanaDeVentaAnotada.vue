<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '../BotonBase.vue';
import VentanaModal from '../VentanaModal.vue';
import type { PreguntaDeVenta } from '../../composables/usar-pregunta-de-venta';
import { cuadra, ligables, tituloDeLaPregunta } from '../../utilidades/ventas-anotadas';
import ElegirVentasAnotadas from './ElegirVentasAnotadas.vue';
import ElegirVentasDelDia from './ElegirVentasDelDia.vue';
import MesDelImpuestoDeLasVentas from './MesDelImpuestoDeLasVentas.vue';
import PieDelDia from './PieDelDia.vue';
import PreguntaDelDia from './PreguntaDelDia.vue';
import PreguntaDeLaVenta from './PreguntaDeLaVenta.vue';

/** «¿Es la factura de la venta n.º X?» Ninguna respuesta viene dada; cerrar no pierde lo escrito. */
const props = defineProps<{ pregunta: PreguntaDeVenta; encima?: boolean }>();
// Las mismas referencias de la pregunta: así la plantilla escribe en ellas sin tocar la propiedad.
const { mes, motivo } = props.pregunta;
const abierta = computed(() => props.pregunta.abierta.value);
const eligiendo = computed(() => abierta.value?.paso === 'elegir');
const delDia = computed(() => abierta.value?.paso === 'dia' || abierta.value?.paso === 'elegirDia');
const titulo = computed(() => {
  if (delDia.value) {
    return abierta.value!.paso === 'dia' ? '¿Es la factura de las ventas de este día?' : 'Elegir las ventas';
  }
  if (!abierta.value || eligiendo.value) return 'Elegir las ventas de la factura';
  return abierta.value.halladas.ventas.length
    ? tituloDeLaPregunta(abierta.value.halladas.ventas)
    : 'Antes de registrar';
});
const hayCandidatas = computed(() => ligables(abierta.value?.halladas.ventas ?? []).length > 0);
const sePuedeLigar = computed(() => {
  const { ids, falta } = props.pregunta;
  if (!abierta.value || falta.value) return false;
  const { halladas, factura } = abierta.value;
  return !eligiendo.value || cuadra(halladas.ventas, ids.value, factura.totalCentavos);
});
/** Abierta desde el aviso no hay nada que registrar todavía: «no» solo vuelve al formulario. */
const desdeElAviso = computed(() => !abierta.value?.conPregunta);
const textoDeNo = computed(() => {
  if (desdeElAviso.value) return 'Ninguna: volver al formulario';
  if (hayCandidatas.value) return 'No, es otra venta';
  return 'Registrar aparte';
});
</script>

<template>
  <VentanaModal :abierta="!!abierta" :titulo="titulo" :encima="encima" enfocar-titulo @cerrar="pregunta.cerrar">
    <div v-if="abierta" class="space-y-4">
      <PreguntaDelDia v-if="abierta.paso === 'dia'" :del-dia="pregunta.delDia" @opcion="pregunta.opcionDelDia" />
      <ElegirVentasDelDia v-else-if="abierta.paso === 'elegirDia'" :del-dia="pregunta.delDia" />
      <ElegirVentasAnotadas
        v-else-if="eligiendo"
        :halladas="abierta.halladas"
        :elegidas="pregunta.ids.value"
        :factura="abierta.factura"
        @marcar="pregunta.marcar"
      />
      <PreguntaDeLaVenta
        v-else
        :halladas="abierta.halladas"
        :elegidas="pregunta.ids.value"
        @marcar="pregunta.escoger"
      />
      <MesDelImpuestoDeLasVentas
        v-if="abierta.paso !== 'elegirDia'"
        v-model:mes="mes"
        v-model:motivo="motivo"
        :meses="pregunta.meses.value"
        :hay-que-elegir="pregunta.hayQueElegir.value"
        :de-otra-caja="pregunta.deOtraCaja.value"
      />
      <p v-if="pregunta.error.value" role="alert" class="text-sm text-red-700 dark:text-red-300">
        {{ pregunta.error.value }}
        <RouterLink
          v-if="pregunta.ventaPorAbrir.value"
          class="block font-medium underline"
          :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: pregunta.ventaPorAbrir.value } }"
          target="_blank"
        >
          Abrir la venta en otra pestaña
        </RouterLink>
      </p>
    </div>
    <template v-if="abierta" #pie>
      <PieDelDia v-if="delDia" :pregunta="pregunta" />
      <div v-else class="flex w-full flex-col gap-2">
        <BotonBase
          v-if="eligiendo || hayCandidatas"
          :deshabilitado="!sePuedeLigar"
          :cargando="pregunta.enviando.value"
          @click="pregunta.si"
        >
          {{ eligiendo ? 'Usar las elegidas' : 'Sí, es la misma venta' }}
        </BotonBase>
        <BotonBase variante="secundario" :deshabilitado="pregunta.enviando.value" @click="pregunta.no">
          {{ textoDeNo }}
        </BotonBase>
        <BotonBase
          v-if="!eligiendo && abierta.halladas.ventas.length"
          variante="fantasma"
          :cargando="pregunta.buscando.value"
          @click="pregunta.elegirOtras"
        >
          Elegir otras ventas
        </BotonBase>
        <BotonBase v-if="!desdeElAviso" variante="fantasma" @click="pregunta.cerrar">Cancelar</BotonBase>
      </div>
    </template>
  </VentanaModal>
</template>
