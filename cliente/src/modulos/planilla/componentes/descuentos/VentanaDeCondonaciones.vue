<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  AVISO_AL_ANULAR_CONDONACION,
  textoDeCondonacion,
} from '../../composables/descuentos/condonaciones-de-descuento';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';
import type { usarCondonaciones } from '../../composables/descuentos/usar-condonaciones';
import ListaDeMovimientos from './ListaDeMovimientos.vue';

/** Lo que se le ha perdonado a la persona de un descuento, y anular lo que se registró por error. */
const props = defineProps<{ pantalla: ReturnType<typeof usarCondonaciones> }>();
const { ventana, filas, cargando, anulacion } = props.pantalla;
const { anulando, motivo, formulario } = anulacion;
</script>

<template>
  <VentanaModal :abierta="ventana.abierta" titulo="Condonaciones del descuento" ancha @cerrar="pantalla.cerrar">
    <div v-if="ventana.descuento" class="space-y-4">
      <p class="text-sm">
        <span class="font-semibold">{{ NOMBRES_DE_CLASE[ventana.descuento.clase] }}</span> de {{ ventana.persona }}
      </p>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <p v-else-if="!filas.length" class="text-sm text-tierra-600 dark:text-tierra-300">
        A este descuento no se le ha perdonado nada.
      </p>
      <ListaDeMovimientos
        v-else
        v-model="motivo"
        :movimientos="filas"
        etiqueta="Condonaciones registradas"
        :texto-de="textoDeCondonacion"
        puede-anular
        :anulando="anulando"
        :aviso-de-anulacion="AVISO_AL_ANULAR_CONDONACION"
        :error="formulario.errores.value.motivo"
        :enviando="formulario.enviando.value"
        @empezar="anulacion.empezar"
        @anular="anulacion.anular"
        @cancelar="anulacion.cancelar"
      />
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cerrar</BotonBase>
    </template>
  </VentanaModal>
</template>
