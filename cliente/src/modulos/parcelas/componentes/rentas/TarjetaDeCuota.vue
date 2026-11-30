<script setup lang="ts">
import { computed } from 'vue';
import { Ban, CheckCheck, Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  accionesDeCuota,
  descripcionDeLaRenta,
  nombreDelContrato,
  nombreDelEstadoDeCuota,
  situacionDeCuota,
  textoDeVencimiento,
} from '../../composables/rentas/edicion-de-rentas';
import type { CuotaDeLaLista } from '../../servicios/rentas.api';

/**
 * Una cuota del calendario: cuándo vence, qué se espera, su estado y, solo si el estado lo permite y el usuario puede
 * marcar, los botones de acción. Con `sinContrato` (dentro de la ficha del contrato) no repite los datos del contrato.
 */
const props = defineProps<{ cuota: CuotaDeLaLista; hoy: string; sinContrato?: boolean }>();
const emit = defineEmits<{ marcar: []; omitir: []; desmarcar: [] }>();

const situacion = computed(() => situacionDeCuota(props.cuota, props.hoy));
const acciones = computed(() => accionesDeCuota(props.cuota.estado));
const aviso = computed(() => textoDeVencimiento(props.cuota, props.hoy));
const tonoDelEstado = computed(() => {
  if (props.cuota.estado === 'documentada') return 'campo';
  return props.cuota.estado === 'omitida' ? 'tierra' : situacion.value === 'vencida' ? 'rojo' : 'trigo';
});
</script>

<template>
  <TarjetaBase
    class="space-y-2"
    :class="situacion === 'vencida' ? 'border-l-4 border-l-red-600' : ''"
    :aria-label="`Cuota ${cuota.numero} del contrato ${nombreDelContrato(cuota)}`"
  >
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-semibold">{{ descripcionDeLaRenta(cuota) }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Vence el {{ formatearFecha(cuota.vencimiento) }}<span v-if="aviso"> · {{ aviso }}</span>
        </p>
      </div>
      <InsigniaBase :tono="tonoDelEstado">{{ nombreDelEstadoDeCuota(cuota.estado) }}</InsigniaBase>
    </div>
    <p v-if="!sinContrato" class="text-sm">
      Contrato {{ nombreDelContrato(cuota) }} · {{ cuota.contraparte }} · {{ cuota.localidadNombre }}
      <InsigniaBase class="ml-1">{{ cuota.lado === 'recibido' ? 'Recibido' : 'Otorgado' }}</InsigniaBase>
    </p>
    <p class="text-xs text-tierra-500">
      Período del {{ formatearFecha(cuota.periodoDesde) }} al {{ formatearFecha(cuota.periodoHasta) }}
    </p>
    <p v-if="cuota.referencia" class="text-sm break-words">Referencia: {{ cuota.referencia }}</p>
    <p v-if="cuota.motivoDeOmision" class="text-sm break-words">Motivo de la omisión: {{ cuota.motivoDeOmision }}</p>
    <div
      v-if="acciones.marcar || acciones.desmarcar"
      v-permiso="'parcelas.rentas.marcar'"
      class="flex flex-wrap gap-2 pt-1"
    >
      <BotonBase v-if="acciones.marcar" pequeno :icono="CheckCheck" @click="emit('marcar')">
        {{ cuota.lado === 'recibido' ? 'Ya llegó la factura' : 'Ya se cobró' }}
      </BotonBase>
      <BotonBase v-if="acciones.omitir" pequeno variante="secundario" :icono="Ban" @click="emit('omitir')">
        Omitir
      </BotonBase>
      <BotonBase v-if="acciones.desmarcar" pequeno variante="secundario" :icono="Undo2" @click="emit('desmarcar')">
        Devolver a pendiente
      </BotonBase>
    </div>
  </TarjetaBase>
</template>
