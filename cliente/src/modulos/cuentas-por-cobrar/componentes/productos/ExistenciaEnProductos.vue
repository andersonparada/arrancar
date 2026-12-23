<script setup lang="ts">
import { toRef } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarVenderSinControl } from '../../composables/productos/usar-vender-sin-control';
import type { Producto } from '../../servicios/productos.api';
import VentanaDeVenderSinControl from './VentanaDeVenderSinControl.vue';

/** Encima de la lista: lo que hoy no se puede vender por el control de existencias y cómo resolverlo. */
const props = defineProps<{ productos: Producto[]; recargar: () => Promise<unknown> }>();
defineEmits<{ verPorVincular: [] }>();
// El composable recibe lo que la página ya trajo; no vuelve a pedir la lista.
const { abierta, afectados, porVincular, enviando, cambiar } = usarVenderSinControl(toRef(props, 'productos'), () =>
  props.recargar(),
);
const caja =
  'mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100';
</script>

<template>
  <div v-if="afectados.length" role="status" :class="caja">
    <p class="min-w-0 flex-1">
      {{
        afectados.length === 1 ? '1 producto descarga existencia' : `${afectados.length} productos descargan existencia`
      }}
      y no se ofrecen al vender: el control de existencias está apagado.
    </p>
    <BotonBase
      v-permiso="'cuentas-por-cobrar.productos.vender-sin-control'"
      variante="secundario"
      pequeno
      @click="abierta = true"
    >
      Vender sin control de existencia
    </BotonBase>
  </div>
  <div v-if="porVincular.length" role="status" :class="caja">
    <p class="min-w-0 flex-1">
      {{
        porVincular.length === 1
          ? '1 bien sin control no se puede vender'
          : `${porVincular.length} bienes sin control no se pueden vender`
      }}: abra cada uno y vincúlelo a un artículo.
    </p>
    <BotonBase variante="secundario" pequeno @click="$emit('verPorVincular')">Verlos</BotonBase>
  </div>
  <VentanaDeVenderSinControl
    :abierta="abierta"
    :productos="afectados"
    :enviando="enviando"
    @confirmar="cambiar"
    @cerrar="abierta = false"
  />
</template>
