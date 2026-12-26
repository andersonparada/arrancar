<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import type { EdicionDeCorreccion } from '../../composables/pagos/correccion-de-pago';
import { avisoAntesDeLaPlanilla, diaMuyAnterior } from '../../composables/pagos/limite-de-entrega';
import { NOMBRES_DE_CONSTANCIA } from '../../composables/pagos/textos-de-pagos';

/** «Corregir el pago»: solo el día en que se entregó, quién pagó y la firma o huella. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeCorreccion>({ required: true });
const hoy = fechaDeHoy();
const adelanto = computed(() => {
  const { fechaDeEntrega, inicio } = edicion.value;
  if (diaMuyAnterior(fechaDeEntrega, inicio)) return null;
  return avisoAntesDeLaPlanilla(fechaDeEntrega, inicio);
});
const constancias = Object.entries(NOMBRES_DE_CONSTANCIA).map(([valor, texto]) => ({ valor, texto }));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Corregir el pago" @cerrar="emit('cerrar')">
    <form id="form-correccion-de-pago" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        El dinero no se mueve: los montos y las personas quedan igual. Si falta o sobra una persona, o el monto está
        mal, no se corrige aquí.
      </p>
      <CampoTexto
        v-model="edicion.fechaDeEntrega"
        etiqueta="¿Qué día se entregó el dinero?"
        tipo="date"
        :maximo="hoy"
        requerido
        :error="errores.fechaDeEntrega"
      />
      <p
        v-if="adelanto"
        class="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700"
        role="status"
      >
        {{ adelanto }}
      </p>
      <CampoTexto
        v-model="edicion.pagador"
        etiqueta="Quién pagó"
        requerido
        :longitud-maxima="150"
        :error="errores.pagador"
      />
      <CampoSelector
        v-for="persona in edicion.personas"
        :key="persona.reciboId"
        v-model="persona.constancia"
        :etiqueta="persona.nombre"
        :opciones="constancias"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
        ayuda="Quedará en la bitácora. Por ejemplo: se pagó el sábado y se anotó el lunes."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">No corregir</BotonBase>
      <BotonBase tipo="submit" form="form-correccion-de-pago" :cargando="enviando">Guardar la corrección</BotonBase>
    </template>
  </VentanaModal>
</template>
