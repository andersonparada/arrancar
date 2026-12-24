<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeDevolucion } from '../../composables/saldos/edicion-de-devolucion';
import {
  admiteReferencia,
  creaMovimiento,
  NOMBRES_DE_MEDIOS,
  pideReferencia,
} from '../../composables/saldos/medios-de-devolucion';
import type { MedioDeBancos, MedioDeDevolucion, MediosParaDevolver } from '../../servicios/tipos-de-saldos';

/** Cómo se entrega el dinero, con qué datos y quién lo recibe. */
const props = defineProps<{
  medios: MediosParaDevolver;
  disponibles: MedioDeDevolucion[];
  avisos: string[];
  errores: Record<string, string>;
}>();
const edicion = defineModel<EdicionDeDevolucion>({ required: true });
const porNombre = (lista: MedioDeBancos[]) => [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const opciones = computed(() => [
  { valor: null, texto: 'Elija cómo' },
  ...props.disponibles.map((medio) => ({ valor: medio, texto: NOMBRES_DE_MEDIOS[medio] })),
]);
const conMovimiento = computed(() => creaMovimiento(edicion.value.medio, props.medios.bancosActivo));
</script>

<template>
  <div class="grid gap-4 sm:grid-cols-2">
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <CampoSelector
      v-model="edicion.medio"
      etiqueta="Cómo se devuelve"
      requerido
      :opciones="opciones"
      :error="errores.medio"
    />
    <p class="text-sm text-tierra-600 sm:col-span-2 dark:text-tierra-300">
      Entregarle al cliente su mismo cheque no es una devolución: es anular el cobro.
    </p>
    <ul v-if="avisos.length > 0" class="space-y-1 text-sm font-medium sm:col-span-2" role="status">
      <li v-for="aviso in avisos" :key="aviso">{{ aviso }}</li>
    </ul>
    <CampoSelector
      v-if="conMovimiento && edicion.medio === 'cheque'"
      v-model="edicion.chequeraId"
      etiqueta="Chequera"
      requerido
      :opciones="opcionesDeRegistros(porNombre(medios.chequeras), (m) => m.nombre, true)"
      :error="errores.chequeraId"
    />
    <CampoSelector
      v-if="edicion.medio === 'nota_de_debito'"
      v-model="edicion.cuentaBancariaId"
      etiqueta="Cuenta bancaria"
      requerido
      :opciones="opcionesDeRegistros(porNombre(medios.cuentas), (m) => m.nombre, true)"
      :error="errores.cuentaBancariaId"
    />
    <CampoTexto
      v-if="conMovimiento"
      v-model="edicion.beneficiario"
      etiqueta="A nombre de"
      ayuda="Vacío: a nombre del cliente."
      :longitud-maxima="150"
      :error="errores.beneficiario"
    />
    <CampoTexto
      v-if="admiteReferencia(edicion.medio, medios.bancosActivo)"
      v-model="edicion.referencia"
      etiqueta="Referencia"
      :requerido="pideReferencia(edicion.medio, medios.bancosActivo)"
      :longitud-maxima="100"
      :error="errores.referencia"
    />
    <CampoTexto
      v-model="edicion.recibidoPor"
      etiqueta="Quién recibe el dinero"
      requerido
      :longitud-maxima="150"
      :error="errores.recibidoPor"
    />
    <CampoTexto
      v-model="edicion.entregadoPor"
      etiqueta="Quién entrega el dinero, si no es usted"
      :longitud-maxima="150"
      :error="errores.entregadoPor"
    />
    <label v-if="conMovimiento && edicion.medio === 'cheque'" class="flex items-center gap-2 text-sm">
      <input v-model="edicion.noNegociable" type="checkbox" class="size-5 rounded accent-campo-700" />
      Cheque no negociable
    </label>
  </div>
</template>
