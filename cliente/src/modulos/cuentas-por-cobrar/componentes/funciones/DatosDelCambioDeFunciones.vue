<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { DatosDelCambio } from '../../composables/funciones/edicion-de-funciones';

defineProps<{ errores: Record<string, string> }>();
const datos = defineModel<DatosDelCambio>({ required: true });
</script>

<template>
  <div class="grid gap-4">
    <CampoTexto
      v-model="datos.motivo"
      etiqueta="Motivo del cambio"
      ayuda="Queda en la bitácora junto con lo que había antes."
      :error="errores['motivo']"
      :longitud-maxima="500"
      requerido
    />
    <CampoTexto
      v-if="datos.pideConteo"
      v-model="datos.conteo"
      etiqueta="Valor de la mercadería contada hoy (Q)"
      ayuda="La empresa tiene mercadería: cuéntela y escriba su valor total. Quedará como inventario periódico."
      modo-de-entrada="decimal"
      :error="errores['conteo.valor']"
      requerido
    />
    <fieldset
      v-if="datos.pideSegundaPersona"
      class="grid gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950"
    >
      <legend class="px-1 text-sm font-semibold">Autorización de otra persona</legend>
      <p class="text-sm">
        Apagar esta función necesita que otra persona con permiso para configurar las funciones se identifique aquí.
      </p>
      <CampoTexto
        v-model="datos.usuario"
        etiqueta="Usuario de quien autoriza"
        :error="errores['segundaPersona.usuario']"
        sin-correccion
        autocompletar="off"
        requerido
      />
      <CampoTexto
        v-model="datos.contrasena"
        etiqueta="Contraseña de quien autoriza"
        tipo="password"
        :error="errores['segundaPersona.contrasena']"
        autocompletar="off"
        requerido
      />
    </fieldset>
  </div>
</template>
