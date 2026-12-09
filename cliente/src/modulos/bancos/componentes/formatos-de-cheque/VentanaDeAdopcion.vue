<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { VistaDeAdopcion } from '../../composables/formatos-de-cheque/adopcion-de-version';
import { cajasDelEditor, fantasmasDelEditor } from '../../composables/formatos-de-cheque/geometria-del-editor';
import { lugaresDelEditor } from '../../composables/formatos-de-cheque/lugares-del-editor';
import { textoDeFueraDelPapel } from '../../composables/formatos-de-cheque/textos-del-editor';
import type { RechazoDeAdopcion } from '../../composables/formatos-de-cheque/usar-adopcion-de-version';
import LienzoDelFormato from './LienzoDelFormato.vue';

/**
 * «Ver y adoptar»: cómo quedaría el formato con la versión nueva de su plantilla. El papel muestra la versión nueva y,
 * punteado, dónde estaba cada campo que se mueve; abajo la lista de lo que cambia y lo que pasará al adoptar.
 */
const props = defineProps<{
  vista: VistaDeAdopcion | null;
  enviando: boolean;
  rechazo: RechazoDeAdopcion | null;
}>();
const emit = defineEmits<{ cerrar: []; confirmar: [] }>();

const lugares = computed(() => (props.vista ? lugaresDelEditor(props.vista.despues) : []));
const cajas = computed(() => (props.vista ? cajasDelEditor(props.vista.despues) : []));
const fantasmas = computed(() => (props.vista ? fantasmasDelEditor(props.vista.despues, props.vista.antes) : []));
const claves = computed(() => props.vista?.fueraDelPapel.map((fuera) => fuera.clave) ?? []);
</script>

<template>
  <VentanaModal
    :abierta="vista !== null"
    :titulo="vista ? `Adoptar la versión ${vista.version}` : 'Adoptar versión'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <div v-if="vista" class="space-y-4">
      <p class="text-sm">
        El formato «{{ vista.registro.nombre }}» pasará de la versión {{ vista.registro.versionDeBase }} a la
        {{ vista.version }} de su plantilla. Sus ajustes se conservan; lo que cambia es lo que trae la plantilla.
      </p>
      <p v-if="vista.motivo" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800">
        Lo que dice soporte: {{ vista.motivo }}
      </p>

      <LienzoDelFormato
        :formato="vista.despues"
        :lugares="lugares"
        :cajas="cajas"
        :fantasmas="fantasmas"
        :capas="{}"
        elegida=""
        solo-lectura
        :fuera="claves"
        :arrastre="null"
        @elegir="() => undefined"
        @arrastrar="() => undefined"
        @escala="() => undefined"
      />
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        El papel muestra cómo quedaría con la versión nueva; lo punteado es donde está hoy cada campo que se mueve.
      </p>

      <section aria-label="Lo que cambia">
        <h3 class="mb-1 text-sm font-semibold">Lo que cambia</h3>
        <ul v-if="vista.cambios.length" class="list-disc space-y-1 pl-5 text-sm">
          <li v-for="cambio in vista.cambios" :key="cambio.texto">{{ cambio.texto }}</li>
        </ul>
        <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
          Las medidas de este formato no cambian: solo se actualiza la versión.
        </p>
      </section>

      <ul
        v-if="vista.fueraDelPapel.length"
        class="list-disc space-y-1 rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        role="alert"
      >
        <li v-for="fuera in vista.fueraDelPapel" :key="fuera.clave">
          {{ fuera.etiqueta }}: {{ textoDeFueraDelPapel(fuera.lados) }}
        </li>
        <li>Con la versión nueva el sistema no dejará adoptarla: antes ajuste ese campo en este formato.</li>
      </ul>

      <p class="rounded-lg bg-trigo-300/30 p-3 text-sm text-tierra-800 dark:bg-trigo-500/10 dark:text-trigo-300">
        Al adoptar, este formato y las chequeras que lo ajustan quedan sin probar: tendrá que imprimir la prueba de
        alineación otra vez antes de imprimir cheques reales. Queda en la auditoría.
      </p>

      <div
        v-if="rechazo"
        class="space-y-1 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        role="alert"
      >
        <p>{{ rechazo.mensaje }}</p>
        <p v-if="rechazo.consejo">{{ rechazo.consejo }}</p>
      </div>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Ahora no</BotonBase>
      <BotonBase :cargando="enviando" @click="emit('confirmar')"> Adoptar la versión {{ vista?.version }} </BotonBase>
    </template>
  </VentanaModal>
</template>
