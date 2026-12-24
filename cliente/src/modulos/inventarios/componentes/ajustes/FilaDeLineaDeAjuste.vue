<script setup lang="ts">
import { errorDeCantidad, errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { computed } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  causasDelTipo,
  type EdicionDeLineaDeAjuste,
  type TipoDeLinea,
} from '../../composables/ajustes/edicion-de-ajuste';
import {
  ayudaDeCausa,
  ayudaDelNumeroDeSoporte,
  ETIQUETAS_DE_CAUSA_DE_AJUSTE,
} from '../../composables/ajustes/textos-de-ajuste';

/**
 * Una línea del ajuste: el artículo, si le falta o le sobra, cuánto y por qué. Según la causa pide lo que le toca: el
 * número del acta o la denuncia (faltantes), la salida que corrige (error de registro) o el costo (sobrante).
 */
const props = defineProps<{
  indice: number;
  errores: Record<string, string>;
  opcionesDeArticulos: OpcionDeRegistro[];
  opcionesDeUnidades: OpcionDeRegistro[];
  opcionesDeLotes: OpcionDeRegistro[];
  opcionesDeSalidas: OpcionDeRegistro[];
  manejaLotes: boolean;
  verCostos: boolean;
  puedeVerSalidas: boolean;
  /** Si la empresa genera débito fiscal a la fecha del ajuste; sin saberlo, se asume que sí. */
  conIva: boolean;
}>();
const linea = defineModel<EdicionDeLineaDeAjuste>({ required: true });
const emit = defineEmits<{
  elegirArticulo: [];
  cambiarTipo: [tipo: TipoDeLinea];
  cambiarCausa: [];
  quitar: [];
}>();

const opcionesDeTipo: OpcionDeRegistro[] = [
  { valor: 'faltante', texto: 'Falta mercadería (faltante)' },
  { valor: 'sobrante', texto: 'Sobra mercadería (sobrante)' },
];
const opcionesDeCausa = computed<OpcionDeRegistro[]>(() => [
  { valor: null, texto: 'Elija la causa' },
  ...causasDelTipo(linea.value.tipo)
    .map((causa) => ({ valor: causa as string | null, texto: ETIQUETAS_DE_CAUSA_DE_AJUSTE[causa] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
]);
const campo = (nombre: string) => props.errores[`lineas.${props.indice}.${nombre}`];
const esFaltante = computed(() => linea.value.tipo === 'faltante');
const ayudaDeLaCausa = computed(() => (linea.value.causa ? ayudaDeCausa(linea.value.causa, props.conIva) : undefined));

function elegirArticulo(valor: string | null | undefined): void {
  linea.value.articuloId = valor ?? null;
  emit('elegirArticulo');
}

function elegirTipo(valor: string | null | undefined): void {
  emit('cambiarTipo', valor === 'sobrante' ? 'sobrante' : 'faltante');
}
</script>

<template>
  <div class="space-y-3 rounded-xl bg-white p-3 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <CampoSelector
          :model-value="linea.articuloId"
          :etiqueta="`Artículo ${indice + 1}`"
          :opciones="opcionesDeArticulos"
          requerido
          :error="campo('articuloId')"
          @update:model-value="elegirArticulo"
        />
      </div>
      <BotonBase
        class="mt-6"
        variante="fantasma"
        :icono="Trash2"
        :aria-label="`Quitar el artículo ${indice + 1}`"
        @click="emit('quitar')"
      />
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CampoSelector
        :model-value="linea.tipo"
        etiqueta="¿Qué pasó?"
        :opciones="opcionesDeTipo"
        requerido
        @update:model-value="elegirTipo"
      />
      <CampoSelector
        v-if="manejaLotes"
        v-model="linea.loteId"
        etiqueta="Lote"
        :opciones="opcionesDeLotes"
        requerido
        :error="campo('loteId')"
      />
      <CampoTexto
        v-model="linea.cantidad"
        :etiqueta="esFaltante ? 'Cantidad que falta' : 'Cantidad que sobra'"
        :revisar="errorDeCantidad"
        tipo="number"
        paso="any"
        requerido
        :error="campo('cantidad')"
      />
      <CampoSelector
        v-if="opcionesDeUnidades.length > 1"
        v-model="linea.unidadId"
        etiqueta="Unidad"
        :opciones="opcionesDeUnidades"
        :error="campo('unidadId')"
      />
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoSelector
        v-model="linea.causa"
        etiqueta="Causa"
        :opciones="opcionesDeCausa"
        requerido
        :error="campo('causa')"
        @update:model-value="emit('cambiarCausa')"
      />
      <CampoTexto
        v-if="esFaltante"
        v-model="linea.soporteNumero"
        etiqueta="Número del acta o de la denuncia"
        :ayuda="ayudaDelNumeroDeSoporte(conIva)"
        :error="campo('soporteNumero')"
      />
      <CampoSelector
        v-if="linea.causa === 'error_de_registro' && puedeVerSalidas"
        v-model="linea.movimientoDeOrigenId"
        etiqueta="Salida que corrige"
        :opciones="opcionesDeSalidas"
        requerido
        :error="campo('movimientoDeOrigenId')"
      />
      <CampoTexto
        v-if="linea.causa === 'sobrante' && verCostos && linea.referenciaDeCosto === 'no_hay'"
        v-model="linea.costoTotal"
        :revisar="errorDeMonto"
        etiqueta="Costo total (Q)"
        ayuda="El artículo todavía no tiene un costo con qué valorar lo que sobra."
        tipo="number"
        paso="any"
        requerido
        :error="campo('costoTotal')"
      />
    </div>
    <p
      v-if="linea.causa === 'sobrante' && linea.referenciaDeCosto === 'hay'"
      class="text-sm text-tierra-600 dark:text-tierra-300"
    >
      El costo lo pone el sistema al aprobar; no hay que escribirlo.
    </p>
    <p v-if="ayudaDeLaCausa" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">{{ ayudaDeLaCausa }}</p>
    <p
      v-if="linea.causa === 'error_de_registro' && !puedeVerSalidas"
      role="alert"
      class="text-sm text-red-700 dark:text-red-300"
    >
      Para elegir la salida que corrige necesita el permiso de ver las existencias y movimientos. Pídalo a quien
      administra los accesos.
    </p>
    <CampoTexto v-model="linea.observacion" etiqueta="Observación (opcional)" :longitud-maxima="300" />
  </div>
</template>
