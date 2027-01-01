<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeMeLlego } from '../../composables/por-facturar/edicion-de-me-llego';

/** El encabezado de «Me llegó»: a mano lo de siempre; la fecha y quién lo recibió ya vienen puestos. */
defineProps<{
  proveedores: OpcionDeRegistro[];
  bodegas: OpcionDeRegistro[];
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeMeLlego>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-model="edicion.proveedorId"
      etiqueta="Proveedor"
      :opciones="proveedores"
      requerido
      aviso-en-lista="¿No aparece? Pida que lo registren en Proveedores. Mientras tanto, tómele foto al vale."
      :error="errores.proveedorId"
    />
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.bodegaId"
        etiqueta="Bodega que recibe"
        :opciones="bodegas"
        requerido
        :error="errores.bodegaId"
      />
      <CampoTexto v-model="edicion.numeroDeVale" etiqueta="Número de vale o envío" :error="errores.numeroDeVale" />
    </div>
    <DetallePlegable :abrir="!!(errores.fecha || errores.recibidoPor)">
      <summary class="min-h-11 cursor-pointer py-2 text-sm font-medium">Fecha, quién lo recibió y notas</summary>
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoTexto v-model="edicion.fecha" etiqueta="Fecha en que llegó" tipo="date" :error="errores.fecha" />
        <CampoTexto v-model="edicion.recibidoPor" etiqueta="Quién lo recibió" :error="errores.recibidoPor" />
        <CampoTexto
          v-model="edicion.observaciones"
          class="sm:col-span-2"
          etiqueta="Observaciones"
          multilinea
          :error="errores.observaciones"
        />
      </div>
    </DetallePlegable>
  </div>
</template>
