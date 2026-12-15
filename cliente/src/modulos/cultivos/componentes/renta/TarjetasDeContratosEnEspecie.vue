<script setup lang="ts">
import { CalendarPlus, Wheat } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { tituloDeContrato } from '../../composables/renta/detalles-de-renta';
import { dependeDeLaCosecha, nombreDelMes } from '../../composables/renta/meses-de-renta';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';

/** Los contratos que se pagan en especie, con sus meses por devengar (los más antiguos primero) como botones. */
defineProps<{
  tarjetas: Array<{ contrato: ContratoParaRenta; detalles: DetalleDeRegistro[]; pendientes: string[] }>;
  cargando: boolean;
  fallo: boolean;
}>();
const emit = defineEmits<{ devengar: [contrato: ContratoParaRenta, mes: string | null]; reintentar: [] }>();
const MESES_VISIBLES = 4;

/** Lo que depende de la cosecha se devenga por ciclo, no por mes: no hay meses «por devengar». */
const insigniaDe = (contrato: ContratoParaRenta, pendientes: number): string => {
  if (dependeDeLaCosecha(contrato)) return 'Por cosecha';
  return pendientes ? `${pendientes} por devengar` : 'Al día';
};
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="fallo"
    :icono="Wheat"
    titulo="No se pudo cargar la renta"
    descripcion="Revise la conexión e inténtelo de nuevo."
  >
    <BotonBase variante="secundario" @click="emit('reintentar')">Reintentar</BotonBase>
  </EstadoVacio>
  <EstadoVacio
    v-else-if="!tarjetas.length"
    :icono="Wheat"
    titulo="No hay contratos que se paguen en especie"
    descripcion="Cuando una tierra recibida en arrendamiento se pague en quintales o en un porcentaje de la cosecha, su contrato aparece aquí para devengar la renta de cada mes. Se registra en Parcelas, en Contratos."
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="{ contrato, detalles, pendientes } in tarjetas" :key="contrato.id">
      <TarjetaDeRegistro
        :titulo="tituloDeContrato(contrato)"
        :detalles="detalles"
        permiso="cultivos.asignaciones.crear"
        :insignia="insigniaDe(contrato, pendientes.length)"
        sin-editar
      >
        <template #acciones-extra>
          <span v-permiso="'cultivos.asignaciones.crear'" class="contents">
            <BotonBase
              v-for="mes in pendientes.slice(0, MESES_VISIBLES)"
              :key="mes"
              variante="secundario"
              pequeno
              :icono="CalendarPlus"
              @click="emit('devengar', contrato, mes)"
            >
              {{ nombreDelMes(mes) }}
            </BotonBase>
            <BotonBase
              v-if="dependeDeLaCosecha(contrato)"
              variante="secundario"
              pequeno
              :icono="CalendarPlus"
              @click="emit('devengar', contrato, null)"
            >
              Devengar de un ciclo
            </BotonBase>
            <BotonBase v-else variante="fantasma" pequeno @click="emit('devengar', contrato, null)">
              {{
                pendientes.length > MESES_VISIBLES ? `Otro mes (${pendientes.length - MESES_VISIBLES} más)` : 'Otro mes'
              }}
            </BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
