<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { TEXTO_DE_QUE_ES_MERMA, TEXTO_DEL_DICTAMEN } from '../../composables/mermas/detalles-de-margen';
import type { EdicionDeMargen } from '../../composables/mermas/edicion-de-margen';
import ArticulosDelMargen from './ArticulosDelMargen.vue';
import DatosDelDictamen from './DatosDelDictamen.vue';

/** Registrar el dictamen de un experto o un porcentaje de control. No se edita: se anula y se registra otro. */
defineProps<{
  opcionesDeArticulos: OpcionDeRegistro[];
  opcionesDeBodegas: OpcionDeRegistro[];
  errores: Record<string, string>;
  enviando: boolean;
}>();
const edicion = defineModel<EdicionDeMargen>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const RESPALDOS = [
  { valor: 'dictamen', texto: 'Dictamen de un experto' },
  { valor: 'control', texto: 'Porcentaje solo para control, sin dictamen' },
];
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Nuevo porcentaje de merma" @cerrar="emit('cerrar')">
    <form id="form-de-margen" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm" role="note">{{ TEXTO_DE_QUE_ES_MERMA }}</p>
      <CampoSelector v-model="edicion.respaldo" etiqueta="Respaldo" requerido :opciones="RESPALDOS" />
      <DatosDelDictamen v-if="edicion.respaldo === 'dictamen'" v-model="edicion" :errores="errores" />
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.valeDesde"
          etiqueta="Vale desde"
          tipo="date"
          requerido
          :error="errores.valeDesde"
        />
        <CampoTexto
          v-model="edicion.valeHasta"
          etiqueta="Vale hasta"
          tipo="date"
          ayuda="En blanco si no trae fecha de fin: se revisa en un año."
          :error="errores.valeHasta"
        />
      </div>
      <ArticulosDelMargen
        v-model="edicion.articulos"
        :opciones-de-articulos="opcionesDeArticulos"
        :opciones-de-bodegas="opcionesDeBodegas"
        :errores="errores"
      />
      <CampoTexto
        v-model="edicion.condiciones"
        etiqueta="Condiciones (opcional)"
        multilinea
        contar
        :longitud-maxima="500"
        ayuda="Las que puso el experto: temperatura, empaque, tiempo de exhibición…"
        :error="errores.condiciones"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ TEXTO_DEL_DICTAMEN }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" :disabled="enviando" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-margen" :cargando="enviando">Registrar</BotonBase>
    </template>
  </VentanaModal>
</template>
