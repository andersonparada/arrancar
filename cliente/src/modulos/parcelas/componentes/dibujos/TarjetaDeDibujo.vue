<script setup lang="ts">
import { computed } from 'vue';
import { Map as IconoDePlano, Ruler, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  detallesDeDibujo,
  insigniaDeDibujo,
  tituloDeDibujo,
  usadoEnMedicion,
} from '../../composables/dibujos/detalles-de-dibujo';
import type { AjustesDeSuperficie } from '../../composables/superficie/unidades-de-superficie';
import type { Dibujo } from '../../servicios/dibujos.api';
import type { Medicion } from '../../servicios/mediciones.api';
import FiguraDelTerreno from './FiguraDelTerreno.vue';

const props = defineProps<{ dibujo: Dibujo; mediciones: Medicion[]; ajustes: AjustesDeSuperficie }>();
const emit = defineEmits<{ usar: []; mostrar: []; anular: [] }>();

const vigente = computed(() => props.dibujo.estado === 'vigente');
const usado = computed(() => usadoEnMedicion(props.dibujo, props.mediciones));
/** El contorno de la primera parte, sin repetir el punto de cierre. */
const contorno = computed(() => props.dibujo.geometriaDelPlano.coordinates[0]?.[0]?.slice(0, -1) ?? []);
/** Solo se numeran las esquinas marcadas, no los puntos de una orilla. */
const esquinas = computed(() => (props.dibujo.metodo === 'esquinas' ? contorno.value : []));
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDeDibujo(dibujo)"
    :detalles="detallesDeDibujo(dibujo, ajustes)"
    :insignia="insigniaDeDibujo(dibujo)"
    permiso="parcelas.dibujos.anular"
    sin-editar
  >
    <template #destacado>
      <FiguraDelTerreno
        class="w-full"
        :posiciones="esquinas"
        :orilla="contorno"
        cerrada
        :etiqueta="`Forma del ${tituloDeDibujo(dibujo)}`"
      />
    </template>
    <template v-if="vigente" #acciones-extra>
      <span v-if="!usado" v-permiso="'parcelas.mediciones.crear'" class="contents">
        <BotonBase pequeno :icono="Ruler" @click="emit('usar')">Usar esta área</BotonBase>
      </span>
      <span v-else class="self-center text-xs text-tierra-600 dark:text-tierra-300">La usa una medición</span>
      <span v-if="!dibujo.enElPlano" v-permiso="'parcelas.dibujos.crear'" class="contents">
        <BotonBase variante="fantasma" pequeno :icono="IconoDePlano" @click="emit('mostrar')"
          >Mostrar en el plano</BotonBase
        >
      </span>
      <span v-if="!usado" v-permiso="'parcelas.dibujos.anular'" class="contents">
        <BotonBase variante="fantasma" pequeno :icono="X" @click="emit('anular')">Anular</BotonBase>
      </span>
    </template>
  </TarjetaDeRegistro>
</template>
