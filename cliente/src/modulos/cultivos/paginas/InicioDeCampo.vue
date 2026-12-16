<script setup lang="ts">
import { CloudHail, FlaskConical, HardHat, Sprout, Wheat } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { detallesDeCicloReciente, usarCampo } from '../composables/labores/usar-campo';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.campo;
const { ciclos, cargando } = usarCampo();
const clasesDelBoton =
  'flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-campo-700 p-4 text-lg font-semibold text-white hover:bg-campo-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-campo-600 dark:hover:bg-campo-500';
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <nav aria-label="Qué quiere registrar" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <RouterLink v-permiso="'cultivos.labores.crear'" :to="{ name: 'cultivos.campo.labor' }" :class="clasesDelBoton">
        <HardHat class="size-8" aria-hidden="true" />
        Labor
      </RouterLink>
      <RouterLink
        v-permiso="'cultivos.aplicaciones.crear'"
        :to="{ name: 'cultivos.campo.insumos' }"
        :class="clasesDelBoton"
      >
        <FlaskConical class="size-8" aria-hidden="true" />
        Insumos
      </RouterLink>
      <RouterLink
        v-permiso="'cultivos.cosechas.crear'"
        :to="{ name: 'cultivos.campo.cosecha' }"
        :class="clasesDelBoton"
      >
        <Wheat class="size-8" aria-hidden="true" />
        Cosecha
      </RouterLink>
      <RouterLink
        v-permiso="'cultivos.perdidas.crear'"
        :to="{ name: 'cultivos.campo.perdida' }"
        :class="clasesDelBoton"
      >
        <CloudHail class="size-8" aria-hidden="true" />
        Pérdida
      </RouterLink>
    </nav>

    <section class="mt-8" aria-labelledby="recientes">
      <h2 id="recientes" class="mb-3 text-sm font-semibold text-tierra-600 dark:text-tierra-300">
        Ciclos que usó hace poco
      </h2>
      <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
      <EstadoVacio
        v-else-if="!ciclos.length"
        :icono="Sprout"
        titulo="Todavía no hay ciclos recientes"
        descripcion="Cuando registre una labor, el ciclo aparece aquí para registrar la siguiente con un toque."
      />
      <ul v-else class="grid gap-3 sm:grid-cols-2">
        <li v-for="ciclo in ciclos" :key="ciclo.id">
          <RouterLink
            :to="{ name: 'cultivos.campo.labor', query: { cicloId: ciclo.id } }"
            class="block rounded-2xl focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
          >
            <TarjetaBase class="transition hover:-translate-y-0.5 hover:shadow-md">
              <p class="truncate font-semibold">{{ ciclo.codigo }} · {{ ciclo.nombre }}</p>
              <p
                v-for="detalle in detallesDeCicloReciente(ciclo)"
                :key="detalle.etiqueta"
                class="mt-1 text-sm text-tierra-600 dark:text-tierra-300"
              >
                {{ detalle.etiqueta }}: {{ detalle.valor }}
              </p>
              <p class="mt-1 text-xs text-tierra-500">Toque para registrar una labor aquí</p>
            </TarjetaBase>
          </RouterLink>
          <RouterLink
            v-permiso="'cultivos.aplicaciones.crear'"
            :to="{ name: 'cultivos.campo.insumos', query: { cicloId: ciclo.id } }"
            class="mt-1 block rounded-lg px-1 py-2 text-sm font-medium text-campo-800 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
          >
            Aplicar insumos en {{ ciclo.codigo }}
          </RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>
