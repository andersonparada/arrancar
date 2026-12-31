<script setup lang="ts">
import { BookOpen } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import AvisosDelLibro from '../componentes/libro/AvisosDelLibro.vue';
import FacturasDeOtroMes from '../componentes/libro/FacturasDeOtroMes.vue';
import EmisionesDelPeriodo from '../componentes/libro/EmisionesDelPeriodo.vue';
import EncabezadoDelLibro from '../componentes/libro/EncabezadoDelLibro.vue';
import ResumenDelPeriodo from '../componentes/libro/ResumenDelPeriodo.vue';
import SalidasDelLibro from '../componentes/libro/SalidasDelLibro.vue';
import TablaDelLibro from '../componentes/libro/TablaDelLibro.vue';
import VentanaDeEmision from '../componentes/libro/VentanaDeEmision.vue';
import VentanaDeFolio from '../componentes/libro/VentanaDeFolio.vue';
import { etiquetaDePeriodo } from '../composables/documentos/filtros-de-documentos';
import { exigeMotivo } from '../composables/libro/datos-de-emisiones';
import { usarLibro } from '../composables/libro/usar-libro';
import { usarSalidasDelLibro } from '../composables/libro/usar-salidas-del-libro';
import { VENTANA_DEL_LIBRO as ventana } from '../textos-del-libro';

const { periodo, libro, cargando, opcionesDePeriodo } = usarLibro();
const salidas = usarSalidasDelLibro(periodo);
const { emision, correccion } = salidas;
</script>

<template>
  <div class="min-w-0">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <SalidasDelLibro
        :ocupado="salidas.descargando.value"
        :auxiliar="libro?.auxiliar ?? false"
        @exportar="salidas.exportar"
        @borrador="salidas.verBorrador"
        @emitir="emision.abrir"
        @corregir-folio="correccion.abrir(salidas.ultimoFolio.value)"
      />
    </EncabezadoPagina>

    <div class="mb-4 max-w-xs">
      <CampoSelector v-model="periodo" etiqueta="Período" :opciones="opcionesDePeriodo" />
    </div>

    <div :class="{ 'opacity-60': cargando }" :aria-busy="cargando">
      <p v-if="cargando && !libro" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <template v-else-if="libro">
        <EncabezadoDelLibro :libro="libro" />
        <p v-if="libro.auxiliar && libro.nota" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
          {{ libro.nota }}
        </p>
        <AvisosDelLibro :avisos="libro.avisos" />
        <FacturasDeOtroMes :lineas="libro.deOtroMes" />
        <EstadoVacio
          v-if="libro.filas.length === 0"
          :icono="BookOpen"
          :titulo="ventana.sinVentas"
          :descripcion="ventana.sinVentasAyuda"
        />
        <template v-else>
          <TablaDelLibro :libro="libro" />
          <ResumenDelPeriodo :libro="libro" />
        </template>
      </template>
    </div>

    <EmisionesDelPeriodo
      v-if="!libro?.auxiliar || salidas.emisiones.value.length > 0"
      :emisiones="salidas.emisiones.value"
      :ultimo-folio="salidas.ultimoFolio.value"
      @copia="salidas.descargarCopia"
    />
    <VentanaDeEmision
      v-model:motivo="emision.motivo.value"
      :abierta="emision.abierta.value"
      :periodo="etiquetaDePeriodo(periodo)"
      :ultimo-folio="salidas.ultimoFolio.value"
      :pide-motivo="exigeMotivo(salidas.emisiones.value)"
      :enviando="emision.enviando.value"
      :errores="emision.errores.value"
      @emitir="emision.emitir"
      @cerrar="emision.abierta.value = false"
    />
    <VentanaDeFolio
      v-model:folio="correccion.folio.value"
      v-model:motivo="correccion.motivo.value"
      :abierta="correccion.abierta.value"
      :enviando="correccion.enviando.value"
      :errores="correccion.errores.value"
      @guardar="correccion.guardar"
      @cerrar="correccion.abierta.value = false"
    />
  </div>
</template>
