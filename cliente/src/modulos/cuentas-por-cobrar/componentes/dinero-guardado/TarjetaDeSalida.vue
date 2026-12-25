<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeSalida, tituloDeSalida } from '../../composables/dinero-guardado/vista-del-dinero';
import type { SalidaDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { PERMISOS_DEL_DINERO } from '../../textos-de-dinero-guardado';

/** Una salida; la que nació de un pago (a la gente o a un proveedor) se anula donde se hizo el pago. */
defineProps<{ salida: SalidaDeDinero }>();
const emit = defineEmits<{ anular: [] }>();
const seAnulaEnElPago = ({ destino }: SalidaDeDinero): boolean => destino === 'planilla' || destino === 'proveedor';
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDeSalida(salida)"
    :detalles="detallesDeSalida(salida)"
    :permiso="PERMISOS_DEL_DINERO.anularSalida"
    :insignia="salida.estado === 'anulado' ? 'Anulada' : undefined"
    :class="{ 'opacity-70': salida.estado === 'anulado' }"
    sin-editar
  >
    <template #acciones-extra>
      <template v-if="salida.estado === 'vigente'">
        <p v-if="seAnulaEnElPago(salida)" class="text-xs text-tierra-500">Se anula donde se hizo el pago.</p>
        <span v-else v-permiso="PERMISOS_DEL_DINERO.anularSalida" class="contents">
          <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular')">Anular</BotonBase>
        </span>
      </template>
    </template>
  </TarjetaDeRegistro>
</template>
