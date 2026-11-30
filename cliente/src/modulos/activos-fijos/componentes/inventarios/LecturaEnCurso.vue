<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { esGrupo, type Lectura } from '../../composables/inventarios/lineas-de-inventario';
import type { LineaDeInventario } from '../../servicios/inventarios.api';

type Resultado = 'encontrado' | 'no_encontrado' | 'en_otra_ubicacion';

/**
 * La lectura que se está anotando: de qué activo es, qué se encontró (aquí, en otra localidad o nada) y, en un grupo,
 * cuántas unidades. Si lo leído no es de la lista, pregunta antes de anotarlo como sobrante.
 */
defineProps<{
  lectura: Lectura;
  linea: LineaDeInventario | null;
  sinLinea: boolean;
  opcionesDeLocalidad: OpcionDeRegistro[];
  avisoDeMas: string;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const emit = defineEmits<{ guardar: []; sobrante: []; cancelar: [] }>();
const cantidad = defineModel<string>('cantidad', { required: true });
const resultado = defineModel<Resultado>('resultado', { required: true });
const localidadId = defineModel<string | null>('localidadId', { required: true });

const RESULTADOS: { valor: Resultado; texto: string }[] = [
  { valor: 'encontrado', texto: 'Está aquí' },
  { valor: 'en_otra_ubicacion', texto: 'En otra localidad' },
  { valor: 'no_encontrado', texto: 'No lo encontré' },
];
</script>

<template>
  <TarjetaBase class="space-y-3" role="group" aria-label="Lectura en curso">
    <div v-if="sinLinea" class="space-y-3">
      <p role="note" class="text-sm">
        El código <strong class="break-all">{{ lectura.codigo }}</strong> no es de la lista de este inventario. Si el
        activo apareció donde no debía, anótelo como sobrante: queda con su código y se le avisa de qué localidad es. Si
        fue un error de lectura, cancele.
      </p>
      <div class="flex gap-2">
        <BotonBase class="flex-1" :cargando="enviando" @click="emit('sobrante')">Anotar como sobrante</BotonBase>
        <BotonBase variante="secundario" :deshabilitado="enviando" @click="emit('cancelar')">Cancelar</BotonBase>
      </div>
    </div>
    <form v-else-if="linea" class="space-y-3" novalidate @submit.prevent="emit('guardar')">
      <div>
        <p class="font-semibold break-words">{{ linea.descripcion }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ linea.codigo }}<template v-if="esGrupo(linea)"> · grupo de {{ linea.cantidadEsperada }} piezas</template>
        </p>
        <p v-if="linea.resultado !== 'pendiente'" class="mt-1 text-sm">
          Ya contado antes. Lo que anote reemplaza ese conteo.
        </p>
      </div>
      <div
        role="group"
        aria-label="Qué encontró"
        class="grid grid-cols-3 gap-1 rounded-xl bg-tierra-100 p-1 dark:bg-tierra-800"
      >
        <button
          v-for="opcion in RESULTADOS"
          :key="opcion.valor"
          type="button"
          :aria-pressed="resultado === opcion.valor"
          class="rounded-lg px-2 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
          :class="
            resultado === opcion.valor
              ? 'bg-white shadow-sm dark:bg-tierra-700'
              : 'text-tierra-600 dark:text-tierra-300'
          "
          @click="resultado = opcion.valor"
        >
          {{ opcion.texto }}
        </button>
      </div>
      <CampoTexto
        v-if="resultado === 'encontrado' && esGrupo(linea)"
        v-model="cantidad"
        etiqueta="Unidades encontradas"
        tipo="number"
        requerido
        :ayuda="`Se esperaban ${linea.cantidadEsperada}. Si falta alguna, al cerrar se propone darla de baja.`"
        :error="errores.cantidad"
      />
      <p v-if="avisoDeMas" role="note" class="text-sm text-tierra-600 dark:text-tierra-300">{{ avisoDeMas }}</p>
      <CampoSelector
        v-if="resultado === 'en_otra_ubicacion'"
        v-model="localidadId"
        etiqueta="¿En qué localidad la encontró?"
        requerido
        :opciones="opcionesDeLocalidad.filter((opcion) => opcion.valor !== null)"
        :error="errores.localidadId"
      />
      <div class="flex gap-2">
        <BotonBase tipo="submit" class="flex-1" :cargando="enviando">Anotar</BotonBase>
        <BotonBase variante="secundario" :deshabilitado="enviando" @click="emit('cancelar')">Cancelar</BotonBase>
      </div>
    </form>
  </TarjetaBase>
</template>
