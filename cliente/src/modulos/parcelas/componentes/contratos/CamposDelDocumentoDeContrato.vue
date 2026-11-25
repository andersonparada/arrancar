<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeContrato } from '../../composables/contratos/edicion-de-contrato';
import { OPCIONES_DE_DOCUMENTO, OPCIONES_DE_IUSI } from '../../composables/contratos/opciones-de-contrato';

/**
 * El papel que respalda el contrato y su inscripción en el registro. Nada de esto bloquea el guardado: si el contrato
 * debe inscribirse y no lo está, la ficha lo avisa.
 */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeContrato>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.tipoDeDocumento"
        etiqueta="Tipo de documento"
        :opciones="[{ valor: null, texto: 'No se sabe' }, ...opcionesDeLista(OPCIONES_DE_DOCUMENTO, false)]"
        :error="errores.tipoDeDocumento"
      />
      <CampoSelector
        v-model="edicion.iusiACargoDe"
        etiqueta="Quién paga el IUSI"
        :opciones="opcionesDeLista(OPCIONES_DE_IUSI, false)"
        requerido
        :error="errores.iusiACargoDe"
      />
    </div>
    <p v-if="edicion.iusiACargoDe === 'arrendatario'" class="text-xs text-tierra-500">
      Si lo paga el arrendatario por pacto, en el fondo es parte de la renta (mayor renta del arrendador), no un
      impuesto propio del arrendatario.
    </p>
    <CampoTexto
      v-model="edicion.documento"
      etiqueta="Detalle del documento"
      ayuda="Número de escritura, notario y fecha; o «documento privado con firmas legalizadas»."
      :longitud-maxima="300"
      :error="errores.documento"
    />
    <CampoInterruptor
      v-model="edicion.inscrito"
      etiqueta="Está inscrito en el registro"
      descripcion="Un contrato sin inscribir no se puede oponer a terceros, pero sigue siendo válido entre las partes."
    />
    <div v-if="edicion.inscrito" class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.fechaDeInscripcion"
        etiqueta="Fecha de inscripción"
        tipo="date"
        requerido
        :error="errores.fechaDeInscripcion"
      />
      <CampoTexto
        v-model="edicion.datosDeInscripcion"
        etiqueta="Número de inscripción"
        :longitud-maxima="150"
        :error="errores.datosDeInscripcion"
      />
    </div>
  </div>
</template>
