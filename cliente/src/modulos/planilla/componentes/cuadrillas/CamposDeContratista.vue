<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { textoDeAviso, NOMBRES_DE_DOCUMENTO } from '../../composables/cuadrillas/detalles-de-cuadrilla';
import type { EdicionDeCuadrilla } from '../../composables/cuadrillas/edicion-de-cuadrilla';
import { opcionesVigentes } from '../../composables/cuadrillas/opciones-de-cuadrilla';
import type { PersonaParaElegir } from '../../servicios/referencias-de-planilla.api';
import PreguntaSiNo from './PreguntaSiNo.vue';
import TarifasDelContratista from './TarifasDelContratista.vue';

/** Lo de un contratista: quién es, lo que se pregunta sobre quién responde como patrono y lo pactado. */
const props = defineProps<{
  errores: Record<string, string>;
  terceros: PersonaParaElegir[];
  motivos: string[];
  verMontos: boolean;
  pideDesde: boolean;
}>();
const edicion = defineModel<EdicionDeCuadrilla>({ required: true });

const contratistas = computed(() =>
  opcionesVigentes(props.terceros, {
    sirve: (t) => t.activo,
    nombre: (t) => t.nombreMostrar,
    elegido: edicion.value.contratistaTerceroId,
  }),
);
const documentos = [
  { valor: 'factura' as const, texto: NOMBRES_DE_DOCUMENTO.factura },
  { valor: 'factura_especial' as const, texto: NOMBRES_DE_DOCUMENTO.factura_especial },
];
</script>

<template>
  <div class="space-y-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.contratistaTerceroId"
        etiqueta="Contratista"
        requerido
        ayuda="Se registra antes en Terceros."
        :opciones="contratistas"
        :error="errores.contratistaTerceroId"
      />
      <CampoTexto
        v-model="edicion.numeroPatronalDelContratista"
        etiqueta="Número patronal del contratista (opcional)"
        modo-de-entrada="numeric"
        sin-correccion
        :longitud-maxima="12"
        :error="errores.numeroPatronalDelContratista"
      />
      <CampoSelector
        v-model="edicion.documentoDeCobro"
        etiqueta="Documento con que cobra"
        requerido
        texto-vacio="Elija el documento"
        :opciones="documentos"
        :error="errores.documentoDeCobro"
      />
    </div>
    <div class="grid gap-4 sm:grid-cols-3">
      <PreguntaSiNo
        v-model="edicion.contratoEscrito"
        pregunta="¿Hay contrato escrito?"
        :error="errores.contratoEscrito"
      />
      <PreguntaSiNo
        v-model="edicion.mediosPropios"
        pregunta="¿Trabaja con sus propios medios?"
        :error="errores.mediosPropios"
      />
      <PreguntaSiNo
        v-model="edicion.empresaDirigeElTrabajo"
        pregunta="¿La empresa dirige el trabajo?"
        :error="errores.empresaDirigeElTrabajo"
      />
    </div>
    <p
      v-if="motivos.length"
      class="flex gap-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
      role="status"
    >
      <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{{ textoDeAviso('posible_intermediario', motivos) }} Puede guardarla igual.</span>
    </p>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Conviene pedirle su inscripción en el IGSS, su planilla del mes y constancia de que pagó a su gente.
    </p>
    <TarifasDelContratista v-if="verMontos" v-model="edicion" :errores="errores" :pide-desde="pideDesde" />
  </div>
</template>
