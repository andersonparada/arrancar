<script setup lang="ts">
import { Ban, ChartColumn, Lock, LockOpen, Pencil, Scissors, Sprout } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { usarFichaDeCiclo } from '../../composables/ciclos/usar-ficha-de-ciclo';
import { REPORTE_POR_CICLO } from '../../composables/reportes/catalogo-de-reportes';
import { periodoDelCiclo } from '../../composables/reportes/filtro-de-ciclo';

/** Los botones del encabezado de la ficha del ciclo; cada uno solo con su permiso y según el estado del ciclo. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDeCiclo>; cicloId: string }>();
const router = useRouter();
const { ciclo } = props.ficha;
const sesion = usarSesion();
const puedeVerRentabilidad = computed(
  () => props.ficha.veCostos && sesion.puede('cultivos.reportes.ver') && ciclo.value?.estado !== 'anulado',
);
const { siembra, anulacion } = props.ficha.acciones;
const editar = () => router.push({ name: 'cultivos.ciclos.editar', params: { cicloId: props.cicloId } });

function verRentabilidad(): void {
  if (!ciclo.value) return;
  const { desde } = periodoDelCiclo(ciclo.value, new Date());
  const query = { ciclo: props.cicloId, desde };
  void router.push({ name: 'cultivos.reportes.ver', params: { clave: REPORTE_POR_CICLO }, query });
}
</script>

<template>
  <BotonBase v-if="puedeVerRentabilidad" variante="secundario" :icono="ChartColumn" @click="verRentabilidad">
    Ver rentabilidad
  </BotonBase>
  <template v-if="ficha.abierto.value">
    <BotonBase
      v-if="ciclo?.estado === 'planificado'"
      v-permiso="'cultivos.ciclos.editar'"
      :icono="Sprout"
      @click="siembra.abrir"
    >
      Registrar siembra
    </BotonBase>
    <BotonBase
      v-if="ciclo?.estado === 'en_curso'"
      v-permiso="'cultivos.ciclos.cerrar'"
      :icono="Lock"
      @click="ficha.cierres.cierre.abrir"
    >
      Cerrar ciclo
    </BotonBase>
    <BotonBase v-permiso="'cultivos.ciclos.editar'" variante="secundario" :icono="Pencil" @click="editar">
      Editar
    </BotonBase>
    <span v-if="ficha.veCostos && ciclo?.estado === 'en_curso'" v-permiso="'cultivos.ciclos.dividir'" class="contents">
      <BotonBase variante="secundario" :icono="Scissors" @click="ficha.divisiones.dividir.abrir">Dividir</BotonBase>
    </span>
    <BotonBase v-permiso="'cultivos.ciclos.anular'" variante="fantasma" :icono="Ban" @click="anulacion.abrir">
      Anular
    </BotonBase>
  </template>
  <BotonBase
    v-else-if="ciclo?.estado === 'cerrado'"
    v-permiso="'cultivos.ciclos.reabrir'"
    variante="secundario"
    :icono="LockOpen"
    @click="ficha.cierres.reapertura.abrir"
  >
    Reabrir ciclo
  </BotonBase>
</template>
