<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CampoDeFiltro } from '../../composables/reportes/definiciones-de-reportes';
import { opcionesDeLista, type FiltrosDeReporte } from '../../composables/reportes/filtros-de-reportes';

/** Los filtros de un reporte, armados desde su definición; cada cambio vuelve a pedir el reporte. */
defineProps<{
  campos: CampoDeFiltro[];
  opcionesDeLocalidades: OpcionDeRegistro[];
  errores: Record<string, string>;
}>();
defineEmits<{ limpiar: [] }>();
const filtros = defineModel<FiltrosDeReporte>({ required: true });

const opcionesDe = (campo: CampoDeFiltro, localidades: OpcionDeRegistro[]): OpcionDeRegistro[] =>
  campo.tipo === 'localidad' ? localidades : opcionesDeLista(campo.opciones ?? {});
</script>

<template>
  <TarjetaBase>
    <form class="space-y-3" role="search" aria-label="Filtros del reporte" @submit.prevent>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <template v-for="campo in campos" :key="campo.clave">
          <CampoTexto
            v-if="campo.tipo === 'fecha'"
            v-model="filtros[campo.clave]"
            :etiqueta="campo.etiqueta"
            tipo="date"
            :error="errores[campo.clave]"
            :ayuda="campo.ayuda"
          />
          <CampoSelector
            v-else
            v-model="filtros[campo.clave]"
            :etiqueta="campo.etiqueta"
            :opciones="opcionesDe(campo, opcionesDeLocalidades)"
            :error="errores[campo.clave]"
          />
        </template>
      </div>
      <BotonBase variante="secundario" type="button" @click="$emit('limpiar')">Quitar filtros</BotonBase>
    </form>
  </TarjetaBase>
</template>
