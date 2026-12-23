<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { erroresDelRenglon, type EdicionDeProductos } from '../../composables/productos/edicion-de-productos';
import type { OpcionDeProducto } from '../../composables/productos/opciones-de-productos';
import type { PapelDeProducto } from '../../servicios/productos-de-cultivo.api';
import CamposDeProducto from './CamposDeProducto.vue';

defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  articulos: OpcionDeProducto[];
  destinos: OpcionDeProducto[];
  /** Quien edita no puede ver los artículos de Inventarios: no hay nada que elegir. */
  sinPermisoDeArticulos?: boolean;
  /** Se está quitando un producto que ya tiene cosechas en ciclos abiertos. */
  aviso?: string | null;
}>();
const emit = defineEmits<{
  cerrar: [];
  guardar: [];
  agregar: [];
  quitar: [posicion: number];
  papel: [posicion: number, papel: PapelDeProducto];
}>();
const edicion = defineModel<EdicionDeProductos>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Productos del cultivo" ancha @cerrar="emit('cerrar')">
    <form id="form-productos" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Lo que se cosecha de este cultivo. Al guardar, esta lista reemplaza a la anterior: lo que quite aquí se quita
        del cultivo.
      </p>
      <p v-if="sinPermisoDeArticulos" class="rounded-xl bg-trigo-300/30 p-3 text-sm" role="alert">
        Su usuario no puede ver los artículos de Inventarios, así que no podrá elegir el producto. Pida el permiso «Ver
        artículos» a quien administra los accesos.
      </p>
      <CamposDeProducto
        v-for="(renglon, posicion) in edicion.renglones"
        :key="renglon.llave"
        :model-value="renglon"
        :posicion="posicion"
        :errores="erroresDelRenglon(errores, posicion)"
        :articulos="articulos"
        :destinos="destinos"
        @quitar="emit('quitar', posicion)"
        @papel="(papel) => emit('papel', posicion, papel)"
      />
      <BotonBase variante="secundario" :icono="Plus" @click="emit('agregar')">Agregar otro producto</BotonBase>
      <p v-if="aviso" class="rounded-xl bg-trigo-300/30 p-3 text-sm" role="status">{{ aviso }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-productos" :cargando="enviando">Guardar productos</BotonBase>
    </template>
  </VentanaModal>
</template>
