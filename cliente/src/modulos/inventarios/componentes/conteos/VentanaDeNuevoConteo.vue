<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeConteo } from '../../composables/conteos/edicion-de-conteo';

/** Abrir un inventario físico: la bodega (y una categoría si se cuenta solo una parte) y quiénes participan. */
defineProps<{
  opcionesDeBodegas: OpcionDeRegistro[];
  opcionesDeCategorias: OpcionDeRegistro[];
  enviando: boolean;
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeConteo>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Abrir inventario físico" @cerrar="emit('cerrar')">
    <form id="form-de-conteo" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p role="note" class="rounded-lg bg-tierra-100 px-3 py-2 text-sm dark:bg-tierra-800">
        Al abrir se congela lo que el sistema dice que hay. Según la configuración de la empresa, la bodega puede no
        admitir movimientos mientras se cuenta; al abrir se le dirá cuál es el caso.
      </p>
      <CampoSelector
        v-model="edicion.bodegaId"
        etiqueta="Bodega"
        requerido
        :opciones="opcionesDeBodegas"
        :error="errores.bodegaId"
      />
      <CampoSelector
        v-model="edicion.categoriaId"
        etiqueta="Categoría"
        :opciones="opcionesDeCategorias"
        :error="errores.categoriaId"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del conteo"
        tipo="date"
        ayuda="Si la deja vacía, es hoy."
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.participantes"
        etiqueta="Participantes"
        :longitud-maxima="500"
        contar
        :error="errores.participantes"
      />
      <CampoTexto
        v-model="edicion.observaciones"
        etiqueta="Observaciones"
        multilinea
        :longitud-maxima="500"
        contar
        :error="errores.observaciones"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-conteo" :cargando="enviando">Abrir y empezar a contar</BotonBase>
    </template>
  </VentanaModal>
</template>
