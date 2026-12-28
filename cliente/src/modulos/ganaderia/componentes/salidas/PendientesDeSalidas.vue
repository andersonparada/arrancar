<script setup lang="ts">
import { FilePlus, Link2 } from 'lucide-vue-next';
import { reactive } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { tituloDeBaja, tituloDeVenta } from '../../composables/salidas/detalles-de-salidas';
import { cuantosAnimales } from '../../composables/salidas/edicion-de-numeros';
import { ayudaContableDeLaVenta, NOMBRES_DE_SOPORTE } from '../../composables/salidas/textos-de-salidas';
import { usarPendientesDeSalidas } from '../../composables/salidas/usar-pendientes-de-salidas';
import ComprasSinFactura from './ComprasSinFactura.vue';
import VentanaDeDocumento from './VentanaDeDocumento.vue';
import VentanaDeLigaDeVenta from './VentanaDeLigaDeVenta.vue';

/**
 * Las ventas sin documento y las bajas sin soporte, con la acción que las resuelve en la misma fila. La ley exige el
 * documento de la venta al entregar el ganado; la baja sin papel puede no ser deducible.
 */
const p = usarPendientesDeSalidas();
const liga = reactive(p.liga);
const papel = reactive(p.papel);
const sesion = usarSesion();
const enlace =
  'font-medium text-campo-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-600 dark:text-campo-300';
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase v-if="sesion.puede('ganaderia.ventas.ver')">
      <div class="mb-1 flex flex-wrap items-center gap-2">
        <h2 class="font-semibold">Ventas de ganado sin documento</h2>
        <InsigniaBase :tono="p.ventasSinDocumento.value.length ? 'trigo' : 'campo'">
          {{ p.ventasSinDocumento.value.length }}
        </InsigniaBase>
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        La ley exige el documento al entregar el ganado. Aparecen desde el día siguiente a la venta; en rojo, las que ya
        pasaron el plazo.
      </p>
      <p v-if="sesion.moduloActivo('contabilidad')" class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
        {{ ayudaContableDeLaVenta(sesion.moduloActivo('cuentas-por-cobrar')) }}
      </p>
      <p
        v-if="!p.ventasSinDocumento.value.length"
        class="mt-3 text-sm text-campo-800 dark:text-campo-300"
        role="status"
      >
        Todas las ventas tienen su documento.
      </p>
      <ul v-else class="mt-2 divide-y divide-tierra-200 dark:divide-tierra-700">
        <li
          v-for="venta in p.ventasSinDocumento.value"
          :key="venta.id"
          class="flex flex-wrap items-center justify-between gap-2 py-2.5"
        >
          <div class="min-w-0">
            <RouterLink :to="{ name: 'ganaderia.ventas.ficha', params: { ventaId: venta.id } }" :class="enlace">
              {{ tituloDeVenta(venta) }}
            </RouterLink>
            <InsigniaBase v-if="venta.enRojo" tono="rojo" class="ml-2">Vencida</InsigniaBase>
            <p class="text-sm text-tierra-600 dark:text-tierra-300">
              {{ venta.cliente }} · {{ cuantosAnimales(venta.cabezas) }} · {{ formatearFecha(venta.fecha) }}
              <template v-if="venta.diasSinDocumento !== null"> · hace {{ venta.diasSinDocumento }} días</template>
            </p>
          </div>
          <BotonBase v-permiso="'ganaderia.ventas.ligar'" :icono="Link2" pequeno @click="liga.abrir(venta)">
            Ligar documento
          </BotonBase>
        </li>
      </ul>
    </TarjetaBase>

    <ComprasSinFactura />

    <TarjetaBase v-if="sesion.puede('ganaderia.bajas.ver')">
      <div class="mb-1 flex flex-wrap items-center gap-2">
        <h2 class="font-semibold">Bajas sin soporte</h2>
        <InsigniaBase :tono="p.bajasSinSoporte.value.length ? 'trigo' : 'campo'">
          {{ p.bajasSinSoporte.value.length }}
        </InsigniaBase>
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Muertes, robos y extravíos que todavía no tienen el acta, el informe o la denuncia que los respalda: sin ese
        papel la pérdida puede no ser deducible.
      </p>
      <p v-if="!p.bajasSinSoporte.value.length" class="mt-3 text-sm text-campo-800 dark:text-campo-300" role="status">
        Todas las bajas tienen su soporte.
      </p>
      <ul v-else class="mt-2 divide-y divide-tierra-200 dark:divide-tierra-700">
        <li
          v-for="baja in p.bajasSinSoporte.value"
          :key="baja.id"
          class="flex flex-wrap items-center justify-between gap-2 py-2.5"
        >
          <div class="min-w-0">
            <RouterLink :to="{ name: 'ganaderia.bajas.ficha', params: { bajaId: baja.id } }" :class="enlace">
              {{ tituloDeBaja(baja) }}
            </RouterLink>
            <InsigniaBase tono="trigo" class="ml-2">{{ NOMBRES_DE_SOPORTE[baja.soporte] }}</InsigniaBase>
            <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ formatearFecha(baja.fecha) }}</p>
          </div>
          <BotonBase v-permiso="'ganaderia.bajas.crear'" :icono="FilePlus" pequeno @click="p.agregarPapel(baja)">
            Agregar papel
          </BotonBase>
        </li>
      </ul>
    </TarjetaBase>

    <VentanaDeLigaDeVenta
      v-model="liga.edicion"
      :modulos="liga.modulos"
      :errores="liga.errores"
      :enviando="liga.enviando"
      @cerrar="liga.edicion.abierta = false"
      @guardar="liga.guardar"
    />
    <VentanaDeDocumento
      v-model="papel.edicion"
      :errores="papel.errores"
      :enviando="papel.enviando"
      ayuda="El acta notarial, el informe del veterinario o la certificación de la denuncia, según el caso."
      @cerrar="papel.edicion.abierta = false"
      @guardar="papel.guardar"
    />
  </div>
</template>
