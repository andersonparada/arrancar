<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeProducto from '../componentes/productos/CamposDeProducto.vue';
import { usarFormularioDeProducto } from '../composables/productos/usar-formulario-de-producto';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

/** Alta y edición en página completa; sin `productoId` es un producto nuevo. */
const props = defineProps<{ productoId?: string }>();

const router = useRouter();
const ventana = VENTANAS_CUENTAS_POR_COBRAR.productos;
const { edicion, cargando, fallo, cargar, enviando, errores, guardar } = usarFormularioDeProducto(
  props.productoId ?? null,
);
const volver = props.productoId
  ? {
      texto: 'Volver a la ficha',
      ruta: { name: 'cuentas-por-cobrar.productos.ficha', params: { productoId: props.productoId } },
    }
  : { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'cuentas-por-cobrar.productos' } };

async function guardarYVerFicha(): Promise<void> {
  const guardado = await guardar();
  if (guardado) await router.push({ name: 'cuentas-por-cobrar.productos.ficha', params: { productoId: guardado.id } });
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardarYVerFicha">
    <EncabezadoPagina :titulo="productoId ? ventana.editar : ventana.nuevo" :volver="volver" />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <TarjetaBase v-else-if="fallo">
      <p role="alert" class="mb-3 text-sm">
        No se pudo cargar el producto, así que no se puede editar. Vuelva a intentarlo.
      </p>
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </TarjetaBase>
    <TarjetaBase v-else>
      <CamposDeProducto v-model="edicion" :errores="errores" />
    </TarjetaBase>

    <div class="flex justify-end gap-2">
      <BotonBase variante="secundario" @click="router.push(volver.ruta)">Cancelar</BotonBase>
      <BotonBase tipo="submit" :cargando="enviando" :deshabilitado="cargando || fallo">Guardar</BotonBase>
    </div>
  </form>
</template>
