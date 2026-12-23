<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { ETIQUETAS_DE_METODO } from '../../composables/compartido/etiquetas';
import type { EdicionDeCambioDeMetodo } from '../../composables/metodo-de-costeo/edicion-de-cambio-de-metodo';
import type { MetodoDeCosteo } from '../../servicios/metodo-de-costeo.api';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';

/** Cambiar el método con la autorización de la SAT: número, fecha y motivo; `desde` se muestra, no se escribe. */
defineProps<{
  metodoNuevo: MetodoDeCosteo;
  cuandoRige: string;
  hoy: string;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const edicion = defineModel<EdicionDeCambioDeMetodo>({ required: true });
const emit = defineEmits<{ guardar: [] }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="font-semibold">Cambiar el método de costeo</h2>
    <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
      Pasar a «{{ ETIQUETAS_DE_METODO[metodoNuevo] }}» necesita la autorización de la SAT (ISR, art. 41). Rige desde el
      1 de enero del año siguiente al de la autorización (art. 31 del reglamento). La existencia pasa con el mismo
      valor: el ajuste por el cambio lo hace el contador en la contabilidad, según la resolución.
    </p>
    <div class="mt-4 grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="edicion.autorizacionSatNumero"
        etiqueta="Número de la autorización"
        requerido
        :longitud-maxima="60"
        :error="errores.autorizacionSatNumero"
      />
      <CampoTexto
        v-model="edicion.autorizacionSatFecha"
        etiqueta="Fecha de la autorización"
        tipo="date"
        requerido
        :maximo="hoy"
        :ayuda="cuandoRige"
        :error="errores.autorizacionSatFecha"
      />
    </div>
    <CampoTexto
      v-model="edicion.motivo"
      class="mt-4"
      etiqueta="Motivo (opcional)"
      multilinea
      :longitud-maxima="500"
      contar
      :error="errores.motivo"
    />
    <AvisoDeTrabajando :activo="enviando" />
    <div class="mt-4 flex justify-end">
      <BotonBase :cargando="enviando" @click="emit('guardar')">Cambiar método</BotonBase>
    </div>
  </TarjetaBase>
</template>
