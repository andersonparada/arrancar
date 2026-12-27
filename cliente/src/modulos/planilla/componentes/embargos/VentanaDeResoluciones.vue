<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';
import type { usarResoluciones } from '../../composables/embargos/usar-resoluciones';
import AvisosDeLaOrden from './AvisosDeLaOrden.vue';
import CamposDeResolucion from './CamposDeResolucion.vue';
import ListaDeResoluciones from './ListaDeResoluciones.vue';
import PedirDevolucion from './PedirDevolucion.vue';
import RetenidoDeMas from './RetenidoDeMas.vue';

/** Lo que el juzgado comunicó sobre una orden, y la devolución de lo retenido cuando lo ordena. */
const props = defineProps<{
  pantalla: ReturnType<typeof usarResoluciones>;
  puedeRegistrar: boolean;
  puedeDevolver: boolean;
  /** Se abre sobre la ventana de terminar el descuento. */
  encima: boolean;
}>();
const { ventana, resumen, otras, cargando, registro, anulacion, devolucion, deMas } = props.pantalla;
const { edicion, errores, enviando } = registro;
</script>

<template>
  <VentanaModal
    :abierta="ventana.abierta"
    titulo="Resoluciones del juzgado"
    ancha
    :encima="encima"
    @cerrar="pantalla.cerrar"
  >
    <div v-if="ventana.descuento" class="space-y-4">
      <p class="text-sm">
        <span class="font-semibold">{{ NOMBRES_DE_CLASE[ventana.descuento.clase] }}</span> de {{ ventana.persona }} ·
        expediente {{ ventana.descuento.expediente ?? '—' }}
      </p>
      <p v-if="cargando && !resumen" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <form v-else-if="edicion" id="form-resolucion" @submit.prevent="registro.guardar">
        <CamposDeResolucion v-model="edicion" :errores="errores" :otras="otras" />
      </form>
      <template v-else-if="resumen">
        <AvisosDeLaOrden
          :resumen="resumen"
          :descuento="ventana.descuento"
          :puede-terminar="puedeRegistrar"
          @terminar="pantalla.terminarLaOrden"
        />
        <ListaDeResoluciones
          :resoluciones="resumen.resoluciones"
          :anulacion="anulacion"
          :puede-anular="puedeRegistrar"
          :descuento-id="ventana.descuento.id"
          @repetir="registro.repetir"
        />
        <PedirDevolucion v-if="puedeDevolver" :resumen="resumen" :devolucion="devolucion" />
        <RetenidoDeMas
          v-if="puedeDevolver"
          :pantalla="deMas"
          class="border-t border-tierra-200 pt-3 dark:border-tierra-700"
        />
      </template>
    </div>
    <template #pie>
      <template v-if="edicion">
        <BotonBase variante="secundario" @click="registro.cancelar">Volver</BotonBase>
        <BotonBase tipo="submit" form="form-resolucion" :cargando="enviando">Revisar y registrar</BotonBase>
      </template>
      <template v-else>
        <BotonBase variante="secundario" @click="pantalla.cerrar">Cerrar</BotonBase>
        <BotonBase v-if="puedeRegistrar" @click="registro.empezar()">Registrar resolución</BotonBase>
      </template>
    </template>
  </VentanaModal>
</template>
