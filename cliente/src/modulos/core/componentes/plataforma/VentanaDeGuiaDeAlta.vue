<script setup lang="ts">
import { Blocks, CircleAlert, CircleCheck } from 'lucide-vue-next';
import type { VistaDeLaGuia } from '../../composables/plataforma/guia-de-alta';
import BotonBase from '../BotonBase.vue';
import VentanaModal from '../VentanaModal.vue';
import EmpresaEnLaGuiaDeAlta from './EmpresaEnLaGuiaDeAlta.vue';
import RevisionesDeLaGuiaDeAlta from './RevisionesDeLaGuiaDeAlta.vue';

/** La guía avisa y no bloquea: nada de lo que muestra impide trabajar. */
defineProps<{ abierta: boolean; cuenta: string; vista: VistaDeLaGuia | null; cargando: boolean; fallo: string }>();
const emit = defineEmits<{ cerrar: []; modulos: []; entrar: [empresaId: string] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="`Alta de ${cuenta}`" ancha @cerrar="emit('cerrar')">
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Revisando la cuenta…</p>
    <p v-else-if="fallo" class="text-sm text-red-700 dark:text-red-300" role="alert">{{ fallo }}</p>
    <div v-else-if="vista" class="space-y-5">
      <p
        class="flex items-center gap-2 rounded-xl p-3 text-sm font-medium"
        :class="
          vista.totalPendientes
            ? 'bg-trigo-300/40 text-tierra-800 dark:bg-trigo-500/20 dark:text-trigo-300'
            : 'bg-campo-100 text-campo-800 dark:bg-campo-900 dark:text-campo-200'
        "
        role="status"
      >
        <component :is="vista.totalPendientes ? CircleAlert : CircleCheck" class="size-5 shrink-0" aria-hidden="true" />
        {{
          vista.totalPendientes
            ? `Faltan ${vista.totalPendientes} ${vista.totalPendientes === 1 ? 'dato' : 'datos'} por dejar listos. La cuenta puede trabajar mientras tanto.`
            : 'Todo está listo para que el cliente trabaje.'
        }}
      </p>

      <section aria-labelledby="alta-modulos">
        <h3 id="alta-modulos" class="font-semibold">Módulos contratados</h3>
        <p class="mt-1 break-words text-sm text-tierra-600 dark:text-tierra-300">
          {{ vista.modulos.join(', ') || 'Ninguno todavía.' }}
        </p>
        <BotonBase class="mt-2" variante="secundario" pequeno :icono="Blocks" @click="emit('modulos')">
          Cambiar módulos
        </BotonBase>
      </section>

      <section aria-labelledby="alta-empresas">
        <h3 id="alta-empresas" class="font-semibold">Configuración por empresa</h3>
        <p v-if="vista.sinEmpresas" class="mt-1 flex gap-2 text-sm">
          <CircleAlert class="mt-0.5 size-4 shrink-0 text-trigo-600 dark:text-trigo-300" aria-hidden="true" />
          <span><span class="sr-only">Falta: </span>La cuenta no tiene empresas activas.</span>
        </p>
        <ul v-else class="mt-2 space-y-2">
          <EmpresaEnLaGuiaDeAlta
            v-for="empresa in vista.empresas"
            :key="empresa.empresaId"
            :empresa="empresa"
            @entrar="emit('entrar', empresa.empresaId)"
          />
        </ul>
      </section>

      <RevisionesDeLaGuiaDeAlta :revisiones="vista.revisiones" />

      <section aria-labelledby="alta-instalacion">
        <h3 id="alta-instalacion" class="font-semibold">Instalación</h3>
        <ul class="mt-1 space-y-1 text-sm">
          <li v-for="texto in vista.instalacionPendiente" :key="texto" class="flex gap-2">
            <CircleAlert class="mt-0.5 size-4 shrink-0 text-trigo-600 dark:text-trigo-300" aria-hidden="true" />
            <span><span class="sr-only">Falta: </span>{{ texto }}</span>
          </li>
          <li v-for="texto in vista.instalacionLista" :key="texto" class="flex gap-2">
            <CircleCheck class="mt-0.5 size-4 shrink-0 text-campo-700 dark:text-campo-300" aria-hidden="true" />
            <span><span class="sr-only">Listo: </span>{{ texto }}</span>
          </li>
        </ul>
        <p
          v-for="texto in vista.instalacionInformativa"
          :key="texto"
          class="mt-1 text-sm text-tierra-600 dark:text-tierra-300"
        >
          {{ texto }}
        </p>
      </section>

      <section aria-labelledby="alta-contacto">
        <h3 id="alta-contacto" class="font-semibold">Contacto de soporte</h3>
        <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">{{ vista.contacto }}</p>
      </section>
    </div>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cerrar</BotonBase>
    </template>
  </VentanaModal>
</template>
