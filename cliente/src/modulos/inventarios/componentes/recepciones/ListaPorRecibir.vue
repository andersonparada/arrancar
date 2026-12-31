<script setup lang="ts">
import { Inbox } from 'lucide-vue-next';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import type { DocumentoPorRecibir } from '../../composables/recepciones/agrupar-lineas';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import BarraDeSeleccion from './BarraDeSeleccion.vue';
import TarjetaDeDocumentoPorRecibir from './TarjetaDeDocumentoPorRecibir.vue';

/** La bandeja: búsqueda, los documentos con sus líneas y la barra para recibir en lote lo marcado. */
defineProps<{
  documentos: DocumentoPorRecibir[];
  seleccion: string[];
  elegidas: number;
  cargando: boolean;
  hayLineas: boolean;
  /** Id de los proveedores con mercadería anotada sin factura. */
  proveedoresPorLigar: string[];
}>();
const busqueda = defineModel<string>('busqueda', { required: true });
const emit = defineEmits<{
  alternar: [id: string];
  marcarDocumento: [documento: DocumentoPorRecibir, marcar: boolean];
  descartar: [linea: LineaPorRecibir];
  descartarResto: [linea: LineaPorRecibir];
  aplicar: [linea: LineaPorRecibir];
  recibir: [];
  quitarSeleccion: [];
}>();
</script>

<template>
  <CampoTexto
    v-if="hayLineas"
    v-model="busqueda"
    etiqueta="Buscar"
    tipo="search"
    placeholder="Documento, proveedor o concepto"
    class="mb-4 max-w-md"
  />
  <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <EstadoVacio
    v-else-if="!hayLineas"
    :icono="Inbox"
    titulo="No hay nada por recibir"
    descripcion="Las compras del Libro de compras marcadas como inventario aparecen aquí hasta que se reciben completas."
  />
  <EstadoVacio v-else-if="!documentos.length" :icono="Inbox" titulo="Nada coincide con la búsqueda" />
  <ul v-else class="space-y-3">
    <li v-for="documento in documentos" :key="documento.documentoId">
      <TarjetaDeDocumentoPorRecibir
        :documento="documento"
        :seleccion="seleccion"
        :ya-habia-llegado="proveedoresPorLigar.includes(documento.proveedorId)"
        @alternar="(id) => emit('alternar', id)"
        @marcar-todo="(marcar) => emit('marcarDocumento', documento, marcar)"
        @descartar="(linea) => emit('descartar', linea)"
        @descartar-resto="(linea) => emit('descartarResto', linea)"
        @aplicar="(linea) => emit('aplicar', linea)"
      />
    </li>
  </ul>
  <BarraDeSeleccion :cantidad="elegidas" @recibir="emit('recibir')" @quitar="emit('quitarSeleccion')" />
</template>
