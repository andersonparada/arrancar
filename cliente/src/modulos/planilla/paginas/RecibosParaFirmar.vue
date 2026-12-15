<script setup lang="ts">
import { computed } from 'vue';
import { ClipboardCheck, PenLine } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarRecibosParaFirmar } from '../composables/pagos/usar-recibos-para-firmar';
import GrupoParaFirmar from '../componentes/pagos/GrupoParaFirmar.vue';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.recibosParaFirmar;
const hoja = usarRecibosParaFirmar();
const marcadas = computed(() => Object.keys(hoja.elegidas.value).length);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <details class="rounded-xl bg-tierra-100/70 p-3 text-sm dark:bg-tierra-800/60">
      <summary class="cursor-pointer font-medium">Cómo funciona esta hoja</summary>
      <ul class="mt-2 list-disc space-y-1 pl-5 text-tierra-700 dark:text-tierra-200">
        <li>
          Entregue a cada persona su efectivo y pídale que firme su recibo; si no sabe firmar, que ponga su huella.
        </li>
        <li>
          Marque aquí «Firmó» o «Puso huella» y toque «Marcar entregados». Solo usted, como custodio, puede marcarlo.
        </li>
        <li>Una entrega marcada no se deshace; si se equivocó, quien administra debe anular el pago.</li>
        <li>Si una persona dice que no recibió su dinero, el reclamo queda con el recibo firmado como prueba.</li>
      </ul>
    </details>
    <p v-if="hoja.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="hoja.sinRetiros.value"
      :icono="ClipboardCheck"
      titulo="No lleva ningún retiro abierto"
      descripcion="Aquí salen los recibos de los retiros de efectivo en los que usted es el custodio. Quien reparte el retiro entre los recibos deja la hoja lista."
    />
    <EstadoVacio
      v-else-if="!hoja.grupos.value.length"
      :icono="ClipboardCheck"
      titulo="Todo entregado"
      descripcion="No falta ninguna entrega en sus retiros. Si el retiro ya está repartido, avise a quien lo cierra."
    />
    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <p class="mr-auto text-sm" aria-live="polite">
          Faltan <strong>{{ hoja.pendientes.value }}</strong>
          {{ hoja.pendientes.value === 1 ? 'entrega' : 'entregas' }}.
        </p>
        <BotonBase variante="secundario" pequeno @click="hoja.paraTodos('firma')">Todos firmaron</BotonBase>
        <BotonBase variante="secundario" pequeno @click="hoja.paraTodos('huella')">Todos pusieron huella</BotonBase>
      </div>
      <GrupoParaFirmar
        v-for="grupo in hoja.grupos.value"
        :key="grupo.pagoId"
        :grupo="grupo"
        :elegidas="hoja.elegidas.value"
        @elegir="hoja.elegir"
      />
      <div
        class="sticky bottom-0 z-20 flex items-center justify-between gap-3 rounded-2xl bg-white/95 p-3 ring-1 ring-tierra-200 backdrop-blur dark:bg-tierra-900/95 dark:ring-tierra-700"
      >
        <p class="text-sm" aria-live="polite">
          <strong>{{ marcadas }}</strong> por marcar
        </p>
        <BotonBase
          :icono="PenLine"
          :deshabilitado="marcadas === 0"
          :cargando="hoja.enviando.value"
          @click="hoja.marcar"
        >
          Marcar entregados
        </BotonBase>
      </div>
    </template>
  </div>
</template>
