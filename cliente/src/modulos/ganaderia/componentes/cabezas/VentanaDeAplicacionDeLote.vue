<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { ReferenciasDeDescarga } from '../../composables/descarga/usar-referencias-de-descarga';
import type { EdicionDeAplicacion } from '../../composables/sanidad/edicion-de-aplicacion';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import CamposDeAplicacion from '../sanidad/CamposDeAplicacion.vue';

/** Aplicar un producto a cabezas de un lote; los días de retiro son los de la etiqueta. */
defineProps<{
  abierta: boolean;
  productos: ProductoParaAplicar[];
  referencias: ReferenciasDeDescarga;
  errores: Record<string, string>;
  enviando: boolean;
  sinLeche: boolean;
  /** Lo que el sistema no vigila de esta especie; vacío si no hay nada que decir. */
  aviso: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAplicacion>({ required: true });
const cabezas = defineModel<string>('cabezas', { required: true });
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="Aplicar un producto al lote" @cerrar="emit('cerrar')">
    <form id="form-aplicacion-de-lote" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="cabezas"
        etiqueta="A cuántas cabezas"
        modo-de-entrada="numeric"
        autocompletar="off"
        requerido
        :error="errores.cabezas"
      />
      <CamposDeAplicacion
        v-model="edicion"
        :productos="productos"
        :referencias="referencias"
        :errores="errores"
        con-etiqueta
        cantidad-total
        :sin-leche="sinLeche"
      />
      <p v-if="aviso" class="text-sm font-medium text-amber-700 dark:text-amber-400" role="note">{{ aviso }}</p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        El retiro vale para todo el lote. Si ya pasó cabezas a otro lote después de esta fecha, anule antes ese paso y
        repítalo; si cae en un período cerrado de Ganadería, hay que reabrirlo.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-aplicacion-de-lote" :cargando="enviando">Registrar aplicación</BotonBase>
    </template>
  </VentanaModal>
</template>
