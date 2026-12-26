<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import { ayudaDeLaFechaDeAnulacion } from '../../composables/planillas/ayuda-de-anulacion';
import type { EdicionDeAnulacionDePago } from '../../composables/pagos/anulacion-de-pago';

/** Anular un pago o un retiro: dice qué pasa, pide el motivo y, si hace falta, otra fecha contable. */
defineProps<{
  titulo: string;
  consecuencias: string[];
  errores: Record<string, string>;
  enviando: boolean;
  /** Lo que salió del dinero guardado solo se anula con fecha de hoy: no se pide otra. */
  soloHoy?: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnulacionDePago>({ required: true });
const hoy = fechaDeHoy();
const conContabilidad = usarSesion().moduloActivo('contabilidad');
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="titulo" @cerrar="emit('cerrar')">
    <form id="form-anulacion-de-pago" class="space-y-4" @submit.prevent="emit('guardar')">
      <ul class="list-disc space-y-1 pl-5 text-sm text-tierra-700 dark:text-tierra-200">
        <li v-for="texto in consecuencias" :key="texto">{{ texto }}</li>
      </ul>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
        ayuda="Quedará en la bitácora. Por ejemplo: se pagó a la persona equivocada."
      />
      <p v-if="soloHoy" class="text-sm text-tierra-700 dark:text-tierra-200">
        Se anula con fecha de hoy, porque el dinero vuelve hoy a lo guardado.
      </p>
      <CampoTexto
        v-else
        v-model="edicion.fecha"
        etiqueta="Fecha de la anulación"
        tipo="date"
        :maximo="hoy"
        :error="errores.fecha"
        :ayuda="ayudaDeLaFechaDeAnulacion(conContabilidad)"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No anular</BotonBase>
      <BotonBase variante="peligro" tipo="submit" form="form-anulacion-de-pago" :cargando="enviando">Anular</BotonBase>
    </template>
  </VentanaModal>
</template>
