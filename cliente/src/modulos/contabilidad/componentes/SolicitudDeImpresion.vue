<script setup lang="ts">
import { computed } from 'vue';
import { FileText, Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { admiteResumido, opcionesDeLibros, type FormularioDeImpresion } from '../composables/edicion-de-impresion';
import { MES_DE_CIERRE } from '../composables/logica-de-cierre';
import { MODOS_DE_IMPRESION } from '../textos';

/**
 * Qué libro, de qué ejercicio y meses; sacar una copia de prueba o imprimir en definitivo. Con el período 13 solo hay
 * copia: falta el cierre del año.
 */
defineProps<{
  ejercicios: number[];
  meses: { valor: number; texto: string }[];
  rangoFijo: boolean;
  problema: string | null;
  errores: Record<string, string>;
  enviando: boolean;
  descargando: boolean;
}>();
const emit = defineEmits<{ copia: []; imprimir: [] }>();
const formulario = defineModel<FormularioDeImpresion>({ required: true });
const conElCierre = computed(() => formulario.value.hastaMes === MES_DE_CIERRE);
const libros = opcionesDeLibros();
const modos = Object.entries(MODOS_DE_IMPRESION).map(([valor, texto]) => ({ valor, texto }));
</script>

<template>
  <TarjetaBase>
    <form id="form-impresion" novalidate class="space-y-4" @submit.prevent="emit('copia')">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CampoSelector v-model="formulario.libro" etiqueta="Libro" :opciones="libros" :error="errores.libro" />
        <CampoSelector
          v-model="formulario.ejercicio"
          etiqueta="Ejercicio"
          :opciones="ejercicios.map((valor) => ({ valor, texto: String(valor) }))"
          :error="errores.ejercicio"
        />
        <CampoSelector
          v-model="formulario.desdeMes"
          etiqueta="Desde el mes"
          :opciones="meses"
          :deshabilitado="rangoFijo"
          :error="errores.desdeMes"
        />
        <CampoSelector
          v-model="formulario.hastaMes"
          etiqueta="Hasta el mes"
          :opciones="meses"
          :deshabilitado="rangoFijo"
          :error="errores.hastaMes"
        />
      </div>
      <CampoSelector
        v-if="admiteResumido(formulario.libro)"
        v-model="formulario.modo"
        class="max-w-md"
        etiqueta="Cómo se imprime el Diario"
        :opciones="modos"
        :error="errores.modo"
      />
      <p v-if="rangoFijo" class="text-sm text-tierra-600 dark:text-tierra-300">
        El Libro de Inventarios se imprime por ejercicio completo, con el período 13.
      </p>
      <p v-if="conElCierre" class="text-sm text-tierra-600 dark:text-tierra-300">
        Con el período 13 todavía no se imprime en definitivo, porque falta el cierre del año. La copia sí se imprime.
      </p>
      <p v-if="problema" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ problema }}</p>
      <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <BotonBase
          tipo="submit"
          variante="secundario"
          :icono="FileText"
          :cargando="descargando"
          :deshabilitado="!!problema || enviando"
        >
          Ver copia de prueba
        </BotonBase>
        <span v-permiso="'contabilidad.impresiones.imprimir'" class="contents">
          <BotonBase
            :icono="Printer"
            :cargando="enviando"
            :deshabilitado="!!problema || descargando || conElCierre"
            @click="emit('imprimir')"
          >
            Imprimir en definitivo
          </BotonBase>
        </span>
      </div>
      <p class="text-xs text-tierra-500">
        La copia dice «COPIA — sin validez de folio»: no gasta folios ni cierra meses, y se puede sacar de meses
        abiertos.
      </p>
    </form>
  </TarjetaBase>
</template>
