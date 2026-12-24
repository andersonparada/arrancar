<script setup lang="ts">
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { ref } from 'vue';
import { errorDeLaCasilla } from '../../composables/dia/numeros-del-dia';
import { Lock } from 'lucide-vue-next';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  claveDeCelda,
  encabezadoDeDia,
  resumenDeLaFila,
  type Celdas,
  type Pincel,
} from '../../composables/novedades/edicion-de-novedades';
import {
  NOMBRES_DE_MARCA,
  SIN_EXTRAS,
  type ExtrasDelDia,
  type Marca,
} from '../../composables/novedades/novedades-de-captura';
import { cobraPorDia } from '../../composables/novedades/cobro-por-dia';
import { celdaSiguiente, pincelDeLaTecla } from '../../composables/novedades/teclas-de-la-grilla';
import type { Trabajador } from '../../servicios/trabajadores.api';
import EtiquetaDeCuadrilla from './EtiquetaDeCuadrilla.vue';

/**
 * La grilla: una fila por persona y una columna por día. Un toque marca la celda con el pincel elegido; con el teclado,
 * las flechas se mueven y 1, 2, F y Supr marcan. Lo ya registrado se ve en gris con candado y no se toca aquí. A quien
 * tiene sueldo solo se le marca la falta (sus días ya se pagan por el período); las horas extra y unidades ya anotadas
 * se ven bajo su casilla.
 */
const props = defineProps<{
  personas: Trabajador[];
  dias: string[];
  celdas: Celdas;
  yaRegistradas: Celdas;
  extrasRegistrados: Record<string, ExtrasDelDia>;
  /** La jornada de cuadrilla de la que salió algo de cada persona. */
  deCuadrilla: Record<string, string>;
}>();
const extras = defineModel<Record<string, ExtrasDelDia>>('extras', { required: true });
const emit = defineEmits<{ marcar: [clave: string, pincel?: Pincel] }>();

const raiz = ref<HTMLElement | null>(null);
const SIMBOLOS: Record<Marca, string> = { dia: '1', medio: '½', ausencia: 'F' };
const COLORES: Record<Marca, string> = {
  dia: 'bg-campo-700 text-white',
  medio: 'bg-campo-200 text-campo-900 dark:bg-campo-800 dark:text-campo-100',
  ausencia: 'bg-red-700 text-white',
};

const marcaDe = (clave: string): Marca | undefined => props.yaRegistradas[clave] ?? props.celdas[clave];
const etiquetaDeCelda = (persona: Trabajador, fecha: string): string => {
  const clave = claveDeCelda(persona.id, fecha);
  const marca = marcaDe(clave);
  const estado = marca
    ? NOMBRES_DE_MARCA[marca] + (props.yaRegistradas[clave] ? ' (ya registrado)' : '')
    : 'sin marcar';
  return `${persona.nombre}, ${formatearFecha(fecha)}: ${estado}`;
};

function campoDe(id: string): ExtrasDelDia {
  return extras.value[id] ?? SIN_EXTRAS;
}

function escribir(id: string, campo: keyof ExtrasDelDia, valor: string): void {
  extras.value = { ...extras.value, [id]: { ...campoDe(id), [campo]: valor } };
}

function alPulsarUnaTecla(evento: KeyboardEvent, posicion: { fila: number; columna: number }, clave: string): void {
  const pincel = pincelDeLaTecla(evento.key);
  if (pincel) {
    evento.preventDefault();
    emit('marcar', clave, pincel);
    return;
  }
  const destino = celdaSiguiente(posicion, evento.key, { filas: props.personas.length, columnas: props.dias.length });
  if (destino.fila === posicion.fila && destino.columna === posicion.columna) return;
  evento.preventDefault();
  raiz.value?.querySelector<HTMLElement>(`[data-fila="${destino.fila}"][data-columna="${destino.columna}"]`)?.focus();
}
</script>

<template>
  <div ref="raiz" class="max-w-full overflow-x-auto rounded-2xl ring-1 ring-tierra-200/70 dark:ring-tierra-700">
    <table class="w-full border-separate border-spacing-0 text-sm">
      <caption class="sr-only">
        Días trabajados por persona. Flechas para moverse; 1 día completo, 2 medio día, F falta, Supr borrar.
      </caption>
      <thead>
        <tr>
          <th scope="col" class="sticky left-0 z-10 min-w-36 bg-tierra-50 p-2 text-left font-medium dark:bg-tierra-900">
            Persona
          </th>
          <th
            v-for="dia in dias"
            :key="dia"
            scope="col"
            class="bg-tierra-50 p-1 text-center font-normal dark:bg-tierra-900"
            :title="formatearFecha(dia)"
          >
            <span class="block text-xs text-tierra-500">{{ encabezadoDeDia(dia).letra }}</span>
            <span class="block font-medium">{{ encabezadoDeDia(dia).numero }}</span>
          </th>
          <th scope="col" class="bg-tierra-50 p-2 text-center font-medium dark:bg-tierra-900">Marcados</th>
          <th scope="col" class="bg-tierra-50 p-2 text-center font-medium dark:bg-tierra-900">Horas extra</th>
          <th scope="col" class="bg-tierra-50 p-2 text-center font-medium dark:bg-tierra-900">Unidades</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(persona, fila) in personas"
          :key="persona.id"
          class="border-t border-tierra-100 dark:border-tierra-800"
        >
          <th scope="row" class="sticky left-0 z-10 bg-white p-2 text-left font-medium dark:bg-tierra-900">
            <span class="block max-w-44 truncate">{{ persona.nombre }}</span>
            <span v-if="!cobraPorDia(persona)" class="block text-xs font-normal text-tierra-600 dark:text-tierra-300">
              Con sueldo: solo faltas
            </span>
            <EtiquetaDeCuadrilla v-if="deCuadrilla[persona.id]" :jornada-id="deCuadrilla[persona.id]!" />
          </th>
          <td v-for="(dia, columna) in dias" :key="dia" class="p-0.5 text-center">
            <button
              type="button"
              class="relative size-9 rounded-md text-sm font-semibold ring-1 ring-tierra-200 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-700"
              :class="[
                marcaDe(claveDeCelda(persona.id, dia))
                  ? COLORES[marcaDe(claveDeCelda(persona.id, dia))!]
                  : 'bg-white dark:bg-tierra-900',
                yaRegistradas[claveDeCelda(persona.id, dia)] ? 'cursor-not-allowed opacity-50' : '',
              ]"
              :aria-label="etiquetaDeCelda(persona, dia)"
              :aria-disabled="Boolean(yaRegistradas[claveDeCelda(persona.id, dia)])"
              :data-fila="fila"
              :data-columna="columna"
              @click="emit('marcar', claveDeCelda(persona.id, dia))"
              @keydown="alPulsarUnaTecla($event, { fila, columna }, claveDeCelda(persona.id, dia))"
            >
              {{ marcaDe(claveDeCelda(persona.id, dia)) ? SIMBOLOS[marcaDe(claveDeCelda(persona.id, dia))!] : '' }}
              <Lock
                v-if="yaRegistradas[claveDeCelda(persona.id, dia)]"
                class="absolute right-0.5 bottom-0.5 size-2.5"
                aria-hidden="true"
              />
            </button>
          </td>
          <td class="p-2 text-center tabular-nums">{{ resumenDeLaFila(celdas, persona.id).dias }}</td>
          <td class="p-1 [&_[data-nota-de-casilla]]:min-w-36">
            <CasillaDeNumero
              :valor="campoDe(persona.id).horas"
              class="w-16 rounded-md border border-tierra-300 bg-white p-1.5 text-center dark:border-tierra-600 dark:bg-tierra-900"
              :etiqueta="`Horas extra de ${persona.nombre}`"
              :revisar="errorDeLaCasilla"
              @escribir="escribir(persona.id, 'horas', $event)"
            />
            <span
              v-if="extrasRegistrados[persona.id]?.horas"
              class="block text-xs text-tierra-600 dark:text-tierra-300"
            >
              Ya: {{ extrasRegistrados[persona.id]?.horas }}
            </span>
          </td>
          <td class="p-1 [&_[data-nota-de-casilla]]:min-w-36">
            <CasillaDeNumero
              :valor="campoDe(persona.id).unidades"
              class="w-16 rounded-md border border-tierra-300 bg-white p-1.5 text-center dark:border-tierra-600 dark:bg-tierra-900"
              :etiqueta="`Unidades de ${persona.nombre}`"
              :revisar="errorDeLaCasilla"
              @escribir="escribir(persona.id, 'unidades', $event)"
            />
            <span
              v-if="extrasRegistrados[persona.id]?.unidades"
              class="block text-xs text-tierra-600 dark:text-tierra-300"
            >
              Ya: {{ extrasRegistrados[persona.id]?.unidades }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
