<script setup lang="ts">
import { Ban, CalendarX, ChevronDown, ChevronUp, Gavel, Pencil, Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  accionesDeProteccion,
  detallesDeProteccion,
  estadoDeProteccion,
} from '../../composables/proteccion/detalles-de-proteccion';
import type { usarProteccionDeMaternidad } from '../../composables/proteccion/usar-proteccion-de-maternidad';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/**
 * Embarazo y lactancia (CT arts. 151 c y 153): dato de salud, con permiso propio. Solo fechas; el diagnóstico no se anota.
 * Registrar exige una relación vigente.
 */
const props = defineProps<{ seccion: ReturnType<typeof usarProteccionDeMaternidad>; puedeRegistrar: boolean }>();
const puedeEditar = usarSesion().puede('planilla.embarazo-y-lactancia.editar');
const { seccion } = props;
</script>

<template>
  <section class="space-y-3" aria-label="Embarazo y lactancia">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-base font-semibold">Embarazo y lactancia</h2>
      <BotonBase
        variante="fantasma"
        pequeno
        :icono="seccion.desplegada.value ? ChevronUp : ChevronDown"
        :aria-expanded="seccion.desplegada.value"
        @click="seccion.alternar"
      >
        {{ seccion.desplegada.value ? 'Ocultar' : 'Mostrar' }}
      </BotonBase>
      <BotonBase
        v-if="seccion.desplegada.value && puedeEditar && puedeRegistrar"
        variante="secundario"
        :icono="Plus"
        @click="seccion.abrirRegistro"
      >
        Registrar aviso
      </BotonBase>
    </div>
    <template v-if="seccion.desplegada.value">
      <p v-if="seccion.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <p v-else-if="seccion.fallo.value" class="text-sm text-red-700 dark:text-red-400" role="alert">
        No se pudo cargar esta sección. Vuelva a abrir la ficha.
      </p>
      <p
        v-else-if="!seccion.protecciones.value.length"
        class="rounded-2xl border border-dashed border-tierra-300 p-4 text-sm text-tierra-600 dark:border-tierra-700 dark:text-tierra-300"
      >
        No hay avisos registrados. Si la persona avisa que está embarazada o en lactancia, anote la fecha del aviso para
        que la terminación de la relación lo tome en cuenta.
      </p>
      <TarjetaBase v-for="registro in seccion.protecciones.value" :key="registro.id">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <InsigniaBase :tono="estadoDeProteccion(registro).tono">{{
            estadoDeProteccion(registro).texto
          }}</InsigniaBase>
          <div v-if="puedeEditar" class="flex flex-wrap gap-1">
            <BotonBase
              v-if="accionesDeProteccion(registro).corregir"
              variante="fantasma"
              pequeno
              :icono="Pencil"
              @click="seccion.abrirCorreccion(registro.id)"
              >Corregir</BotonBase
            >
            <BotonBase
              v-if="accionesDeProteccion(registro).autorizar"
              variante="fantasma"
              pequeno
              :icono="Gavel"
              @click="seccion.abrirAutorizacion(registro.id)"
            >
              {{ registro.autorizacion ? 'Cambiar autorización' : 'Autorización judicial' }}
            </BotonBase>
            <BotonBase
              v-if="accionesDeProteccion(registro).cerrar"
              variante="fantasma"
              pequeno
              :icono="CalendarX"
              @click="seccion.abrirCierre(registro.id)"
              >Cerrar</BotonBase
            >
            <BotonBase
              v-if="accionesDeProteccion(registro).anular"
              variante="fantasma"
              pequeno
              :icono="Ban"
              @click="seccion.abrirAnulacion(registro.id)"
              >Anular</BotonBase
            >
          </div>
        </div>
        <dl class="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="detalle in detallesDeProteccion(registro)" :key="detalle.etiqueta" class="min-w-0">
            <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
            <dd class="break-words">{{ detalle.valor }}</dd>
          </div>
        </dl>
      </TarjetaBase>
    </template>
  </section>
</template>
