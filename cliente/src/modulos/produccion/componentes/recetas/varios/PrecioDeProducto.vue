<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { ProductoDeRecetaEditado } from '../../../composables/recetas/edicion-de-receta';

/** El precio con el que se reparte el costo. Solo lo ve y lo escribe quien ve costos. */
defineProps<{ unidad: string | undefined }>();
const producto = defineModel<ProductoDeRecetaEditado>({ required: true });
const cambiar = (datos: Partial<ProductoDeRecetaEditado>): void =>
  void (producto.value = { ...producto.value, ...datos });
// Sin el módulo de ventas no hay otro precio que el de la receta: no se nombra.
const hayVentas = usarSesion().moduloActivo('cuentas-por-cobrar');
</script>

<template>
  <div class="space-y-2">
    <CampoTexto
      :model-value="producto.precio"
      :etiqueta="`¿A cómo lo vende? (por ${unidad ?? 'unidad'})`"
      :ayuda="
        'Con IVA si lo cobra. Sirve para repartir el costo. Si le falta terminarlo, ponga el precio ya rebajado.' +
        (hayVentas ? ' Si tiene un precio en Ventas, se usa ese.' : '')
      "
      modo-de-entrada="decimal"
      @update:model-value="cambiar({ precio: $event ?? '' })"
    />
    <label class="flex items-center gap-2 py-1 text-sm">
      <input
        :checked="producto.sinIva"
        type="checkbox"
        class="accent-campo-700"
        @change="cambiar({ sinIva: ($event.target as HTMLInputElement).checked })"
      />
      No lleva IVA
    </label>
    <label v-if="hayVentas" class="flex items-center gap-2 py-1 text-sm">
      <input
        :checked="producto.usarSiemprePrecio"
        type="checkbox"
        class="accent-campo-700"
        @change="cambiar({ usarSiemprePrecio: ($event.target as HTMLInputElement).checked })"
      />
      Usar siempre este precio
    </label>
  </div>
</template>
