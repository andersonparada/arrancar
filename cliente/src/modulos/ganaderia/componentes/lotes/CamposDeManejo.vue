<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { NOMBRES_DE_PROPIEDAD } from '../../composables/animales/textos-de-animales';
import type { EdicionDeLote } from '../../composables/lotes/edicion-de-lote';

/** Cómo se lleva un lote de ovejas, cabras, cerdos o aves y, por cabezas, de quién son. */
defineProps<{ errores: Record<string, string>; terceros: OpcionDeRegistro[] }>();
const edicion = defineModel<EdicionDeLote>({ required: true });

const MANEJOS = [
  { valor: 'por_animal' as const, texto: 'Con arete: cada animal con su ficha' },
  { valor: 'por_cabezas' as const, texto: 'Por cabezas: solo cuántas hay' },
];
const esAve = computed(() => edicion.value.especie === 'ave');
const porCabezas = computed(() => esAve.value || edicion.value.manejo === 'por_cabezas');
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="font-medium">Cómo se lleva</legend>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoSelector
        v-if="!esAve"
        v-model="edicion.manejo"
        etiqueta="Manejo"
        :opciones="MANEJOS"
        texto-vacio="Elija una opción"
        requerido
        ayuda="Por cabezas, si no llevan arete y solo los cuenta. Con arete, si quiere la ficha de cada uno. No se cambia después de la primera entrada."
        :error="errores.manejo"
      />
      <CampoTexto
        v-model="edicion.lineaGenetica"
        etiqueta="Línea genética (opcional)"
        ayuda="Por ejemplo Cobb 500, Ross 308, Hy-Line o PIC."
        :longitud-maxima="80"
        :error="errores.lineaGenetica"
      />
      <template v-if="porCabezas">
        <CampoSelector
          v-model="edicion.propiedad"
          etiqueta="De quién son"
          :opciones="opcionesDeLista(NOMBRES_DE_PROPIEDAD, false)"
          :error="errores.propiedad"
        />
        <template v-if="edicion.propiedad !== 'propio'">
          <CampoSelector
            v-model="edicion.propietarioId"
            etiqueta="Propietario o socio"
            :opciones="terceros"
            :error="errores.propietarioId"
          />
          <CampoTexto
            v-if="!edicion.propietarioId"
            v-model="edicion.propietario"
            etiqueta="Nombre (si no está en Clientes ni en Proveedores)"
            :longitud-maxima="150"
            :error="errores.propietario"
          />
        </template>
        <CampoTexto
          v-if="edicion.propiedad === 'en_sociedad'"
          v-model="edicion.porcentajePropio"
          etiqueta="Porcentaje propio"
          modo-de-entrada="decimal"
          :error="errores.porcentajePropio"
        />
      </template>
    </div>
  </fieldset>
</template>
