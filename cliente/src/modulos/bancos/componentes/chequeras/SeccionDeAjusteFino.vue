<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import {
  camposAjustables,
  moverElPapel,
  origenDelCampo,
  pasoDelAjuste,
  resumenDelAjuste,
  type EdicionDelAjusteFino,
} from '../../composables/chequeras/ajuste-fino';
import { leerCampo } from '../../composables/formatos-de-cheque/campos-del-formato';
import type { FormatoDeLaChequeraDetalle } from '../../servicios/tipos-de-formatos-de-cheque';
import CampoDeMedida from '../formatos-de-cheque/CampoDeMedida.vue';

/**
 * El ajuste fino de una chequera: el lote de papel del banco puede venir corrido. Primero se mueve toda la hoja con
 * flechas (0,5 mm por toque) y, si un solo dato está corrido, se mueve ese dato. Nada se guarda hasta «Guardar».
 */
const props = defineProps<{ detalle: FormatoDeLaChequeraDetalle; problemas: string[] }>();
const emit = defineEmits<{ 'quitar-todo': [] }>();
const edicion = defineModel<EdicionDelAjusteFino>({ required: true });

const pasoGrande = ref(false);
const clave = ref<string>('beneficiario');
const aviso = ref('');
const desplazamiento = computed(() => edicion.value.editado.desplazamiento);
const opciones = computed(() =>
  camposAjustables(edicion.value.editado)
    .map((entrada) => ({ valor: entrada.clave, texto: entrada.etiqueta }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
);
const campo = computed(() => leerCampo(edicion.value.editado, clave.value));
const deAbajo = computed(() => leerCampo(edicion.value.deAbajo, clave.value));
const origen = computed(() =>
  origenDelCampo(clave.value, {
    cuenta: props.detalle.capas.ajustesDeLaCuenta,
    chequera: props.detalle.capas.ajusteDeLaChequera,
  }),
);
const hayAjuste = computed(() => Object.keys(props.detalle.capas.ajusteDeLaChequera).length > 0);

function mover(dxMm: number, dyMm: number, palabra: string): void {
  const paso = pasoDelAjuste(pasoGrande.value);
  edicion.value = {
    ...edicion.value,
    editado: moverElPapel(edicion.value.editado, { dxMm: dxMm * paso, dyMm: dyMm * paso }),
  };
  const { xMm, yMm } = edicion.value.editado.desplazamiento;
  aviso.value = `Se movió ${palabra}: ahora ${xMm} mm a los lados y ${yMm} mm hacia abajo.`;
}

const FLECHAS = [
  { icono: ArrowLeft, texto: 'Mover a la izquierda', dx: -1, dy: 0, palabra: 'a la izquierda' },
  { icono: ArrowRight, texto: 'Mover a la derecha', dx: 1, dy: 0, palabra: 'a la derecha' },
  { icono: ArrowUp, texto: 'Mover hacia arriba', dx: 0, dy: -1, palabra: 'hacia arriba' },
  { icono: ArrowDown, texto: 'Mover hacia abajo', dx: 0, dy: 1, palabra: 'hacia abajo' },
];
</script>

<template>
  <section class="space-y-4 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700" aria-labelledby="titulo-ajuste">
    <div>
      <h3 id="titulo-ajuste" class="text-sm font-semibold">Ajuste fino de esta chequera</h3>
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        {{ resumenDelAjuste(detalle.capas.ajusteDeLaChequera) }} Solo mueve posiciones: no cambia el formato de la
        cuenta ni las demás chequeras.
      </p>
    </div>

    <div class="space-y-2">
      <p class="text-sm font-medium">Mover todo lo que se imprime</p>
      <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Mover toda la hoja">
        <BotonBase
          v-for="flecha in FLECHAS"
          :key="flecha.texto"
          variante="secundario"
          :icono="flecha.icono"
          class="size-11"
          :aria-label="flecha.texto"
          :title="flecha.texto"
          @click="mover(flecha.dx, flecha.dy, flecha.palabra)"
        />
        <span class="text-sm text-tierra-700 dark:text-tierra-200">
          Ahora: {{ desplazamiento.xMm }} mm a los lados, {{ desplazamiento.yMm }} mm hacia abajo
        </span>
      </div>
      <CampoInterruptor v-model="pasoGrande" etiqueta="Pasos de 5 mm" descripcion="Apagado, cada toque mueve 0,5 mm." />
      <p class="sr-only" role="status" aria-live="polite">{{ aviso }}</p>
    </div>

    <details class="rounded-lg bg-tierra-50 p-3 dark:bg-tierra-800/50">
      <summary class="cursor-pointer text-sm font-medium">Mover un solo dato</summary>
      <div class="mt-3 space-y-3">
        <CampoSelector v-model="clave" etiqueta="Dato" :opciones="opciones" />
        <template v-if="campo">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <CampoDeMedida
              v-model="campo.xMm"
              etiqueta="Desde la izquierda (mm)"
              :ayuda="deAbajo ? `Formato: ${deAbajo.xMm}` : undefined"
            />
            <CampoDeMedida
              v-model="campo.yMm"
              etiqueta="Desde arriba (mm)"
              :ayuda="deAbajo ? `Formato: ${deAbajo.yMm}` : undefined"
            />
            <CampoDeMedida
              v-model="campo.anchoMm"
              etiqueta="Ancho (mm)"
              :ayuda="deAbajo ? `Formato: ${deAbajo.anchoMm}` : undefined"
            />
            <CampoDeMedida v-if="campo.tamanoPt !== undefined" v-model="campo.tamanoPt" etiqueta="Letra (pt)" />
          </div>
          <p class="text-xs text-tierra-600 dark:text-tierra-300">{{ origen }}</p>
        </template>
      </div>
    </details>

    <ul
      v-if="problemas.length"
      class="list-disc space-y-1 rounded-lg bg-red-50 p-3 pl-7 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
      role="alert"
    >
      <li v-for="problema in problemas" :key="problema">{{ problema }}</li>
    </ul>
    <p v-if="detalle.huerfanos.length" class="text-xs text-tierra-600 dark:text-tierra-300">
      Hay ajustes guardados que ya no tienen efecto (el formato de la cuenta cambió). Se quitan al guardar.
    </p>
    <BotonBase v-if="hayAjuste || detalle.huerfanos.length" variante="fantasma" pequeno @click="emit('quitar-todo')">
      Quitar todo el ajuste
    </BotonBase>
  </section>
</template>
