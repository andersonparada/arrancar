<script setup lang="ts">
import { computed, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { escribirEnRenglon, type DiaEnEdicion, type TarjetaEnEdicion } from '../../composables/dia/edicion-del-dia';
import { comoNumero, errorDeLaCasilla } from '../../composables/dia/numeros-del-dia';
import { resultadoDeRepetir } from '../../composables/dia/textos-del-dia';
import type { FormaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

/** «Misma cantidad a todos» o «Mismas horas a todos», diciendo el resultado antes de aplicarlo. */
const props = defineProps<{ tarjeta: TarjetaEnEdicion; dia: DiaEnEdicion; forma: FormaDeLaPantalla }>();
const texto = ref('');
const porHora = computed(() => props.forma.forma === 'hora');
const resultado = computed(() =>
  resultadoDeRepetir(props.tarjeta.renglones.length, texto.value, porHora.value ? 'hora' : (props.forma.unidad ?? '')),
);
const escrito = computed({
  get: () => texto.value,
  set: (v: string | number | null) => (texto.value = String(v ?? '')),
});

function aplicar(): void {
  if (comoNumero(texto.value) === null) return;
  const campo = porHora.value ? 'horas' : 'cantidad';
  for (const renglon of props.tarjeta.renglones) escribirEnRenglon(props.dia, renglon, { [campo]: texto.value.trim() });
  texto.value = '';
}
</script>

<template>
  <div class="space-y-1">
    <div class="flex flex-wrap items-start gap-2">
      <CampoTexto
        v-model="escrito"
        class="min-w-0 flex-1 basis-48"
        :revisar="errorDeLaCasilla"
        :etiqueta="porHora ? 'Mismas horas a todos' : 'Misma cantidad a todos'"
        modo-de-entrada="decimal"
        @keydown.enter.prevent="aplicar"
      />
      <BotonBase class="mt-6" variante="secundario" :deshabilitado="!resultado" @click="aplicar"
        >Ponerles lo mismo</BotonBase
      >
    </div>
    <p class="text-xs text-tierra-600 dark:text-tierra-300" aria-live="polite">{{ resultado }}</p>
  </div>
</template>
