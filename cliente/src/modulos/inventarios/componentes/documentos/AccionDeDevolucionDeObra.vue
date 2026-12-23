<script setup lang="ts">
import { Undo2 } from 'lucide-vue-next';
import { toRef } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';
import { usarDevolucionDeObra } from '../../composables/documentos/usar-devolucion-de-obra';
import type { Documento } from '../../servicios/documentos.api';

/** El botón «Devolver a bodega» de una salida a obra y su ventana: cuánto vuelve de cada artículo. */
const props = defineProps<{ documento: Documento }>();
const emit = defineEmits<{ devuelta: [] }>();
const { edicion, enviando, errores, abrir, guardar } = usarDevolucionDeObra(toRef(props, 'documento'), async () =>
  emit('devuelta'),
);
</script>

<template>
  <span v-permiso="'inventarios.devoluciones-de-obra.crear'" class="contents">
    <BotonBase variante="secundario" :icono="Undo2" class="print:hidden" @click="abrir">Devolver a bodega</BotonBase>
  </span>
  <VentanaModal :abierta="edicion.abierta" titulo="Devolver mercadería de la obra" @cerrar="edicion.abierta = false">
    <form id="form-de-devolucion" class="space-y-4" novalidate @submit.prevent="guardar">
      <p class="text-sm" role="note">
        Escriba cuánto vuelve de cada artículo; deje en blanco lo que se queda en la obra. Vuelve a la misma bodega, al
        costo con que salió, y el costo del activo baja en lo mismo.
      </p>
      <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
      <p v-if="errores.renglones" role="alert" class="text-sm text-red-700 dark:text-red-400">
        {{ errores.renglones }}
      </p>
      <CampoTexto
        v-for="(renglon, indice) in edicion.renglones"
        :key="renglon.movimientoDeSalidaId"
        v-model="renglon.cantidad"
        :etiqueta="renglon.articulo"
        :ayuda="`Salió ${renglon.salido} ${renglon.unidad}`"
        modo-de-entrada="decimal"
        :error="errores[`renglones.${indice}.cantidad`]"
      />
      <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="edicion.abierta = false">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-devolucion" :cargando="enviando">Devolver</BotonBase>
    </template>
  </VentanaModal>
</template>
