<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import LectorDeCodigos from '@/modulos/core/componentes/LectorDeCodigos.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { UltimaAnotacion } from '../../composables/inventarios/usar-lectura-de-inventario';
import type { Lectura } from '../../composables/inventarios/lineas-de-inventario';
import type { LineaDeInventario } from '../../servicios/inventarios.api';
import LecturaEnCurso from './LecturaEnCurso.vue';

/**
 * Lo que se hace al contar desde el teléfono: «Escanear» (o escribir el código y Enter, que es también como escribe un
 * lector de mano). Una pieza se anota de una vez; un grupo pide cuántas unidades se encontraron.
 */
const props = defineProps<{
  lectura: Lectura | null;
  linea: LineaDeInventario | null;
  sinLinea: boolean;
  ultima: UltimaAnotacion | null;
  opcionesDeLocalidad: OpcionDeRegistro[];
  avisoDeMas: string;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{
  leido: [codigo: string];
  escrito: [texto: string];
  guardar: [];
  sobrante: [];
  cancelar: [];
}>();
const cantidad = defineModel<string>('cantidad', { required: true });
const resultado = defineModel<'encontrado' | 'no_encontrado' | 'en_otra_ubicacion'>('resultado', { required: true });
const localidadId = defineModel<string | null>('localidadId', { required: true });
const busqueda = defineModel<string>('busqueda', { required: true });
const raiz = ref<HTMLElement | null>(null);

function alEnviarLaBusqueda(): void {
  if (busqueda.value.trim()) emit('escrito', busqueda.value);
}

/** En una pieza individual no hay campo de cantidad: lleva a la vista y al foco el formulario de lo que se encontró. */
function enfocarLaLectura(): void {
  const grupo = raiz.value?.querySelector<HTMLElement>('[role=group][aria-label="Qué encontró"]');
  grupo?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  grupo?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
}

// Al leer algo, el cursor pasa a lo único que falta (la cantidad); al terminar, vuelve a la búsqueda: el siguiente
// código del lector de mano entra ahí.
watch(
  () => props.linea?.activoId ?? props.lectura?.codigo ?? '',
  async (actual) => {
    await nextTick();
    const campo = actual && props.linea ? 'input[type=number]' : 'input[type=search]';
    const numero = raiz.value?.querySelector<HTMLInputElement>(campo);
    if (numero) return numero.focus();
    if (actual && !props.enviando) enfocarLaLectura();
  },
);
</script>

<template>
  <div ref="raiz" class="space-y-3">
    <LectorDeCodigos :deshabilitado="enviando" :pausado="enviando || lectura !== null" @leido="emit('leido', $event)" />

    <form class="print:hidden" role="search" @submit.prevent="alEnviarLaBusqueda">
      <CampoTexto
        v-model="busqueda"
        etiqueta="Código o descripción"
        tipo="search"
        sin-correccion
        placeholder="Escriba o lea el código y presione Enter"
        ayuda="También filtra la lista de abajo."
      />
    </form>

    <p
      v-if="ultima"
      :role="ultima.esAviso ? 'alert' : 'status'"
      class="rounded-lg px-3 py-2 text-sm"
      :class="
        ultima.esAviso
          ? 'bg-trigo-300/30 dark:bg-trigo-500/20'
          : 'bg-campo-100 text-campo-900 dark:bg-campo-900 dark:text-campo-100'
      "
    >
      <strong>{{ ultima.esAviso ? 'Atención:' : 'Anotado:' }}</strong> {{ ultima.texto }}
    </p>

    <LecturaEnCurso
      v-if="lectura"
      v-model:cantidad="cantidad"
      v-model:resultado="resultado"
      v-model:localidad-id="localidadId"
      :lectura="lectura"
      :linea="linea"
      :sin-linea="sinLinea"
      :opciones-de-localidad="opcionesDeLocalidad"
      :aviso-de-mas="avisoDeMas"
      :enviando="enviando"
      :errores="errores"
      @guardar="emit('guardar')"
      @sobrante="emit('sobrante')"
      @cancelar="emit('cancelar')"
    />
  </div>
</template>
