<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeCuadrilla } from '../../composables/cuadrillas/edicion-de-cuadrilla';
import { opcionesVigentes } from '../../composables/cuadrillas/opciones-de-cuadrilla';
import type { LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';

/** Lo que llevan todas las cuadrillas: nombre, localidad, unidad, vigencia y observaciones. */
const props = defineProps<{ errores: Record<string, string>; localidades: LocalidadParaElegir[] }>();
const edicion = defineModel<EdicionDeCuadrilla>({ required: true });

const localidades = computed(() =>
  opcionesVigentes(props.localidades, {
    sirve: (l) => l.activo,
    nombre: (l) => l.nombre,
    elegido: edicion.value.localidadId,
  }),
);
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre de la cuadrilla"
      requerido
      :longitud-maxima="80"
      placeholder="Carga norte, Corte lote 2…"
      :error="errores.nombre"
    />
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.localidadId"
        etiqueta="Localidad base"
        requerido
        ayuda="La que se propone al anotar cada jornada."
        :opciones="localidades"
        :error="errores.localidadId"
      />
      <CampoTexto
        v-model="edicion.unidad"
        etiqueta="Unidad que se cuenta (opcional)"
        :longitud-maxima="30"
        ayuda="Caja, quintal, viaje, metro… Déjela vacía si solo se cuentan días."
        :error="errores.unidad"
      />
      <CampoTexto
        v-model="edicion.vigenteDesde"
        etiqueta="Vigente desde"
        tipo="date"
        requerido
        :error="errores.vigenteDesde"
      />
      <CampoTexto
        v-model="edicion.vigenteHasta"
        etiqueta="Vigente hasta (opcional)"
        tipo="date"
        :error="errores.vigenteHasta"
      />
    </div>
    <CampoTexto
      v-model="edicion.observaciones"
      etiqueta="Observaciones (opcional)"
      multilinea
      :longitud-maxima="300"
      contar
      :error="errores.observaciones"
    />
  </div>
</template>
