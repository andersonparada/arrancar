<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { OPCIONES_DE_UNIDAD_DE_DOSIS } from '../../composables/productos-sanitarios/edicion-de-producto-sanitario';
import {
  conProducto,
  OPCIONES_DE_VIA,
  textoDeRetiroDeAplicacion,
  type EdicionDeAplicacion,
} from '../../composables/sanidad/edicion-de-aplicacion';
import type { ReferenciasDeDescarga } from '../../composables/descarga/usar-referencias-de-descarga';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import CamposDeRetiro from './CamposDeRetiro.vue';
import DescuentoDeInventario from './DescuentoDeInventario.vue';

/**
 * Los campos de una aplicación sanitaria, para la ventana de un animal y para la Manga. Al elegir el producto propone
 * su dosis y dice cuántos días de retiro trae; los demás datos son opcionales.
 */
const props = defineProps<{
  productos: ProductoParaAplicar[];
  referencias: ReferenciasDeDescarga;
  errores: Record<string, string>;
  /** La fecha viene de la jornada y no se cambia (Manga). */
  sinFecha?: boolean;
  /** Hay animales que no son bovinos ni búfalos: los días de la etiqueta van a la vista. */
  conEtiqueta?: boolean;
  /** Ninguna de las especies se ordeña: no se pregunta ni se anuncia retiro de leche. */
  sinLeche?: boolean;
  /** Aplicación a cabezas de un lote: lo que sale de la bodega es el total, no por animal. */
  cantidadTotal?: boolean;
  /** Lote de aves que ponen: se pide también el retiro de huevos. */
  conHuevos?: boolean;
}>();
const edicion = defineModel<EdicionDeAplicacion>({ required: true });

const opcionesDeProductos = computed(() => [
  { valor: null, texto: 'Elija un producto' },
  ...props.productos.map((producto) => ({ valor: producto.id, texto: producto.nombre })),
]);
const producto = computed(() => props.productos.find((candidato) => candidato.id === edicion.value.productoId));
const conDescuento = computed(() => !!producto.value?.articuloId && props.referencias.puedeDescontar);
const retiro = computed(() => textoDeRetiroDeAplicacion(edicion.value, producto.value, props.sinLeche));

function elegirProducto(id: string | null | undefined): void {
  if (id === edicion.value.productoId) return;
  edicion.value = conProducto(
    edicion.value,
    props.productos.find((candidato) => candidato.id === id),
  );
}
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      :model-value="edicion.productoId"
      etiqueta="Producto"
      :opciones="opcionesDeProductos"
      requerido
      :error="errores.productoId"
      @update:model-value="elegirProducto"
    />
    <p v-if="retiro" class="-mt-2 text-sm font-medium text-trigo-800 dark:text-trigo-300" role="status">
      {{ retiro }}
    </p>
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.dosis"
        etiqueta="Dosis por animal"
        modo-de-entrada="decimal"
        sin-correccion
        :error="errores.dosis"
      />
      <CampoSelector
        v-model="edicion.unidadDeDosis"
        etiqueta="Unidad"
        :opciones="opcionesDeLista(OPCIONES_DE_UNIDAD_DE_DOSIS, true)"
        :error="errores.unidadDeDosis"
      />
    </div>
    <DescuentoDeInventario
      v-if="conDescuento"
      v-model="edicion.descarga"
      :referencias="referencias"
      :errores="errores"
      :cantidad-total="cantidadTotal"
    />
    <CampoTexto
      v-if="!sinFecha"
      v-model="edicion.fecha"
      etiqueta="Fecha"
      tipo="date"
      :maximo="hoyEnIso()"
      requerido
      :error="errores.fecha"
    />
    <CamposDeRetiro
      v-if="conEtiqueta"
      v-model="edicion"
      :errores="errores"
      :sin-leche="sinLeche"
      :con-huevos="conHuevos"
      con-etiqueta
    />
    <details class="rounded-lg border border-tierra-200 px-3 dark:border-tierra-700">
      <summary class="min-h-11 cursor-pointer py-2.5 text-sm font-medium">
        Más datos {{ conEtiqueta ? '(vía, motivo)' : '(vía, motivo, retiro de la etiqueta)' }}
      </summary>
      <div class="space-y-4 pb-3">
        <CampoSelector
          v-model="edicion.via"
          etiqueta="Vía"
          :opciones="opcionesDeLista(OPCIONES_DE_VIA, true)"
          :error="errores.via"
        />
        <CampoTexto v-model="edicion.motivo" etiqueta="Motivo" :longitud-maxima="200" :error="errores.motivo" />
        <CampoTexto
          v-model="edicion.aplicadoPor"
          etiqueta="Aplicado por"
          :longitud-maxima="120"
          :error="errores.aplicadoPor"
        />
        <CamposDeRetiro v-if="!conEtiqueta" v-model="edicion" :errores="errores" :sin-leche="sinLeche" />
      </div>
    </details>
  </div>
</template>
