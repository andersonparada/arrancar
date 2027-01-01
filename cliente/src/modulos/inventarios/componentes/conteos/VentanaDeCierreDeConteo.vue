<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { usarHayPorcentajesDeMerma } from '../../composables/mermas/usar-hay-porcentajes';
import type { EdicionDeCierre } from '../../composables/conteos/edicion-de-conteo';
import { resumenDeDiferencias } from '../../composables/conteos/lineas-de-conteo';
import type { Conteo } from '../../servicios/conteos.api';

/** Cerrar el inventario físico: resume lo contado y lo que va a pasar, y pide confirmar lo que nadie contó. */
const props = defineProps<{ conteo: Conteo; enviando: boolean; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeCierre>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();

const hayPorcentajes = usarHayPorcentajesDeMerma();
const diferencias = computed(() => resumenDeDiferencias(props.conteo.lineas));
const cifras = computed(() => [
  { etiqueta: 'Contados', valor: props.conteo.resumen.contados },
  { etiqueta: 'Sin contar', valor: props.conteo.resumen.pendientes },
  { etiqueta: 'Faltantes', valor: diferencias.value.faltantes },
  { etiqueta: 'Sobrantes', valor: diferencias.value.sobrantes },
  { etiqueta: 'Cuadran', valor: diferencias.value.iguales },
]);
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Cerrar el inventario físico" @cerrar="emit('cerrar')">
    <form id="form-de-cierre" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <dl class="grid grid-cols-3 gap-2 text-center sm:grid-cols-5">
        <div v-for="cifra in cifras" :key="cifra.etiqueta">
          <dt class="text-xs text-tierra-500">{{ cifra.etiqueta }}</dt>
          <dd class="text-xl font-semibold tabular-nums">{{ cifra.valor }}</dd>
        </div>
      </dl>
      <div v-if="conteo.resumen.pendientes > 0" class="space-y-1">
        <CampoInterruptor
          v-model="edicion.confirmarNoContados"
          :etiqueta="
            conteo.resumen.pendientes === 1
              ? 'El artículo sin contar vale 0'
              : `Los ${conteo.resumen.pendientes} artículos sin contar valen 0`
          "
          descripcion="Si hay existencia de ellos, saldrán como faltantes en el ajuste. Si no está seguro, vuelva y cuéntelos."
        />
        <p v-if="errores.confirmarNoContados" role="alert" class="text-sm text-red-700 dark:text-red-400">
          {{ errores.confirmarNoContados }}
        </p>
      </div>
      <CampoTexto
        v-model="edicion.participantes"
        etiqueta="Participantes"
        :longitud-maxima="500"
        contar
        ayuda="Quiénes contaron; salen en el acta para la firma."
        :error="errores.participantes"
      />
      <p v-if="hayPorcentajes" role="note" class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20">
        ¿Se arruinó o se echó a perder algo? Regístrelo antes en Ajustes con su causa; la merma es solo lo que se seca o
        pierde peso.
      </p>
      <p role="note" class="rounded-lg bg-tierra-100 px-3 py-2 text-sm dark:bg-tierra-800">
        Al cerrar ya no se puede contar más y las diferencias se calculan de nuevo con la existencia de ese momento. Si
        hay diferencias, se crea un ajuste por aprobar y el inventario no cambia hasta que alguien lo apruebe.
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Seguir contando</BotonBase>
      <BotonBase tipo="submit" form="form-de-cierre" :cargando="enviando">Cerrar el inventario</BotonBase>
    </template>
  </VentanaModal>
</template>
