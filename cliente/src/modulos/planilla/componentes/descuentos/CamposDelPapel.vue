<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { PAPELES_DE_LA_CUOTA } from '../../composables/descuentos/campos-de-la-clase';
import {
  AYUDA_DE_DOCUMENTO_DE_ANULADO,
  NOMBRES_DE_CONSTANCIA,
} from '../../composables/descuentos/constancia-de-descuento';
import type { EdicionDeConstancia } from '../../composables/descuentos/constancia-de-descuento';
import type { TipoDeConstancia } from '../../servicios/descuentos.tipos';

/** El papel que pide una cuota sindical o un descuento voluntario: basta su número o su fecha. */
const props = defineProps<{ errores: Record<string, string>; tipo: TipoDeConstancia }>();
const edicion = defineModel<EdicionDeConstancia & { copiaDeAnulado?: boolean }>({ required: true });

const esLaCuota = computed(() => props.tipo === 'solicitud_del_sindicato');
const opciones = PAPELES_DE_LA_CUOTA.map((valor) => ({ valor, texto: NOMBRES_DE_CONSTANCIA[valor] }));
const elegido = computed({
  get: () =>
    edicion.value.constanciaTipo === 'autorizacion_del_trabajador' ? edicion.value.constanciaTipo : props.tipo,
  set: (valor: TipoDeConstancia) => (edicion.value.constanciaTipo = valor),
});
</script>

<template>
  <fieldset class="space-y-3">
    <legend class="text-sm font-semibold">
      {{ esLaCuota ? 'Papel que respalda la cuota' : NOMBRES_DE_CONSTANCIA[tipo] }}
    </legend>
    <template v-if="esLaCuota">
      <CampoSelector v-model="elegido" etiqueta="Cuál de los dos tiene" :opciones="opciones" />
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Guarde también la prueba de que la organización está inscrita y de que la cuota es la de sus estatutos o la
        aprobada en asamblea.
      </p>
    </template>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      Obligatorio: anote el número o la fecha del documento y guárdelo en su archivo.
    </p>
    <div class="grid gap-3 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.constanciaNumero"
        etiqueta="Número del documento"
        :longitud-maxima="60"
        :error="errores.constanciaNumero"
      />
      <CampoTexto
        v-model="edicion.constanciaFecha"
        etiqueta="Fecha del documento"
        tipo="date"
        :error="errores.constanciaFecha"
      />
    </div>
    <p v-if="edicion.copiaDeAnulado" class="text-sm text-tierra-700 dark:text-tierra-200" role="note">
      {{ AYUDA_DE_DOCUMENTO_DE_ANULADO }}
    </p>
  </fieldset>
</template>
