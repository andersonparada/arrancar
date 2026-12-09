<script setup lang="ts">
import { Pencil, Wheat } from 'lucide-vue-next';
import AccionesDeIntercambio from '@/modulos/core/componentes/intercambio/AccionesDeIntercambio.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_PAPEL } from '../../composables/productos/edicion-de-productos';
import type { ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';

/** Los productos que se cosechan del cultivo; editarlos reemplaza la lista completa. */
defineProps<{ productos: ProductoDeCultivo[]; cargando: boolean }>();
const PERMISOS_DE_INTERCAMBIO = { importar: 'cultivos.cultivos.importar', exportar: 'cultivos.cultivos.exportar' };
const emit = defineEmits<{ editar: []; exportar: []; importar: [] }>();
</script>

<template>
  <TarjetaBase role="region" aria-labelledby="titulo-de-productos">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="titulo-de-productos" class="text-lg font-semibold">Productos de la cosecha</h2>
      <span class="flex flex-wrap gap-2">
        <AccionesDeIntercambio
          :permisos="PERMISOS_DE_INTERCAMBIO"
          nombre="productos"
          @exportar="emit('exportar')"
          @importar="emit('importar')"
        />
        <BotonBase v-permiso="'cultivos.cultivos.editar'" variante="secundario" :icono="Pencil" @click="emit('editar')">
          Editar productos
        </BotonBase>
      </span>
    </div>
    <p v-if="cargando" class="mt-3 text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!productos.length"
      class="mt-3"
      :icono="Wheat"
      titulo="Este cultivo todavía no tiene productos"
      descripcion="Diga qué artículo de Inventarios se cosecha, para que las cosechas entren a la bodega con su costo."
    />
    <ul v-else class="mt-3 grid gap-3 md:grid-cols-2">
      <li
        v-for="producto in productos"
        :key="producto.id"
        class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="min-w-0 font-medium wrap-break-word">{{ producto.articuloNombre }}</p>
          <InsigniaBase :tono="producto.papel === 'principal' ? 'campo' : 'tierra'">
            {{ OPCIONES_DE_PAPEL[producto.papel] }}
          </InsigniaBase>
        </div>
        <dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <div>
            <dt class="text-xs text-tierra-500">Destino</dt>
            <dd>{{ producto.destinoNombre ?? 'Cualquier destino' }}</dd>
          </div>
          <div>
            <dt class="text-xs text-tierra-500">Cuenta en la producción</dt>
            <dd>{{ formatearSiNo(producto.cuentaEnProduccion) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-tierra-500">Precio de referencia</dt>
            <dd>{{ formatearTexto(producto.precioDeReferencia) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-tierra-500">Merma normal</dt>
            <dd>{{ producto.mermaNormalPct ? `${producto.mermaNormalPct} %` : '—' }}</dd>
          </div>
        </dl>
      </li>
    </ul>
  </TarjetaBase>
</template>
