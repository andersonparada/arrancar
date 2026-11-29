<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { sinCerosFinales } from '../composables/compartido/cantidades';
import { detallesDeLaFichaDeConteo, tituloDeConteo } from '../composables/conteos/detalles-de-conteo';
import { filtrarLineas } from '../composables/conteos/lineas-de-conteo';
import { apiConteos, type ActaDeConteo } from '../servicios/conteos.api';

const props = defineProps<{ conteoId: string }>();
const { datos: acta, cargando } = usarCarga(
  () => apiConteos.acta(props.conteoId),
  null as ActaDeConteo | null,
  'No se pudo cargar el acta.',
);
const imprimir = () => window.print();
const cifra = (valor: string | null): string => (valor === null ? '—' : sinCerosFinales(valor) || '0');
const volver = {
  texto: 'Volver al inventario físico',
  ruta: { name: 'inventarios.conteos.conteo', params: { conteoId: props.conteoId } },
};
</script>

<template>
  <div v-if="acta" class="space-y-4">
    <EncabezadoPagina :titulo="`Acta de ${tituloDeConteo(acta)}`" :descripcion="acta.bodegaNombre" :volver="volver">
      <BotonBase :icono="Printer" class="print:hidden" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>
    <EncabezadoDeImpresion :titulo="`Acta de ${tituloDeConteo(acta)}`" :lineas="[acta.bodegaNombre]" />
    <DatosDelRegistro :detalles="detallesDeLaFichaDeConteo(acta)" />
    <p role="note" class="text-sm">{{ acta.notaDeLaBodega }}</p>

    <div class="overflow-x-auto">
      <table class="w-full text-left text-sm">
        <caption class="sr-only">
          Artículos del inventario físico
        </caption>
        <thead>
          <tr class="border-b border-tierra-300 text-xs text-tierra-600 dark:border-tierra-700">
            <th scope="col" class="py-2 pr-3">Artículo</th>
            <th scope="col" class="py-2 pr-3">Lote</th>
            <th scope="col" class="py-2 pr-3">Unidad</th>
            <th scope="col" class="py-2 pr-3 text-right">Esperado</th>
            <th scope="col" class="py-2 pr-3 text-right">Contado</th>
            <th scope="col" class="py-2 text-right">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="linea in filtrarLineas(acta.lineas, 'todas', '')"
            :key="`${linea.articuloId}|${linea.loteId}`"
            class="border-b border-tierra-100 dark:border-tierra-800"
          >
            <td class="py-2 pr-3">
              {{ linea.articuloNombre }} <span class="text-tierra-500">({{ linea.articuloCodigo }})</span>
            </td>
            <td class="py-2 pr-3">{{ linea.loteCodigo ?? '' }}</td>
            <td class="py-2 pr-3">{{ linea.unidadBaseNombre }}</td>
            <td class="py-2 pr-3 text-right tabular-nums">
              {{ cifra(linea.existenciaAlCerrar ?? linea.existenciaTeorica) }}
            </td>
            <td class="py-2 pr-3 text-right tabular-nums">{{ cifra(linea.contado) }}</td>
            <td class="py-2 text-right tabular-nums">{{ cifra(linea.diferencia) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="mt-12 hidden grid-cols-2 gap-12 text-center text-sm print:grid">
      <p class="border-t border-tierra-500 pt-1">Firma de quien contó</p>
      <p class="border-t border-tierra-500 pt-1">Firma de quien revisó</p>
    </div>
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Acta" :volver="volver" />
</template>
