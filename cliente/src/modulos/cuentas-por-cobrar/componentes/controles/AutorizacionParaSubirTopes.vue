<script setup lang="ts">
import { onMounted, ref } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AutorizacionDeTope, TopeQueSube } from '../../composables/controles/edicion-de-controles';

/** La otra persona que autoriza subir un tope: escribe su usuario y contraseña aquí, sin abrir sesión. */
defineProps<{ topes: TopeQueSube[]; errores: Record<string, string> }>();
const autorizacion = defineModel<AutorizacionDeTope>({ required: true });
const grupo = ref<HTMLFieldSetElement | null>(null);

onMounted(() => {
  grupo.value?.scrollIntoView({ block: 'center' });
  grupo.value?.querySelector('input')?.focus();
});
</script>

<template>
  <fieldset
    ref="grupo"
    class="grid min-w-0 gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950"
  >
    <legend class="px-1 text-sm font-semibold">Autorización de otra persona</legend>
    <div class="text-sm">
      <p v-if="!topes.length">
        El servidor pidió otra persona porque, frente a lo guardado ahora, el cambio sube un tope: puede que alguien lo
        haya bajado mientras tenía la pantalla abierta. Si no quiere subirlo, recargue para ver lo vigente.
      </p>
      <p v-if="topes.length">Está subiendo:</p>
      <ul v-if="topes.length" class="list-disc pl-5">
        <li v-for="tope in topes" :key="tope.etiqueta">
          {{ tope.etiqueta }}: de <strong class="tabular-nums">{{ formatearMonto(tope.antes) }}</strong> a
          <strong class="tabular-nums">{{ formatearMonto(tope.despues) }}</strong>
        </li>
      </ul>
      <p class="mt-2">
        Pida a otra persona con permiso para configurar los controles que escriba aquí su usuario y contraseña, y vuelva
        a guardar.
      </p>
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      <CampoTexto
        v-model="autorizacion.usuario"
        etiqueta="Usuario de quien autoriza"
        :error="errores['segundaPersona.usuario']"
        sin-correccion
        autocompletar="off"
        :requerido="topes.length > 0"
      />
      <CampoTexto
        v-model="autorizacion.contrasena"
        etiqueta="Contraseña de quien autoriza"
        tipo="password"
        :error="errores['segundaPersona.contrasena']"
        autocompletar="off"
        :requerido="topes.length > 0"
      />
    </div>
  </fieldset>
</template>
