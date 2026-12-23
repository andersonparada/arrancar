<script setup lang="ts">
import { Ban, Pencil, Users } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import AsistentesDeLaJornada from '../componentes/jornadas/AsistentesDeLaJornada.vue';
import VentanaDeAnularJornada from '../componentes/jornadas/VentanaDeAnularJornada.vue';
import { detallesDeLaFichaDeJornada, nombreDeLaCuadrilla, porQueNoCambia } from '../composables/jornadas/situaciones';
import { usarFichaDeJornada } from '../composables/jornadas/usar-ficha-de-jornada';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ jornadaId: string }>();
const router = useRouter();
const { jornada, cargando, acciones, anulacion } = usarFichaDeJornada(props.jornadaId);
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.jornadas.titulo}`, ruta: { name: 'planilla.jornadas' } };
const repartir = () => router.push({ name: 'planilla.jornadas.repartir', params: { jornadaId: props.jornadaId } });
const corregir = () => router.push({ name: 'planilla.jornadas.nueva', query: { corrige: props.jornadaId } });
</script>

<template>
  <p v-if="cargando && !jornada" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!jornada" titulo="Jornada" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina
      :titulo="nombreDeLaCuadrilla(jornada)"
      :descripcion="`Jornada del ${formatearFecha(jornada.fecha)}`"
      :volver="volver"
    >
      <BotonBase v-if="acciones.repartir" :icono="Users" @click="repartir">
        {{ jornada.repartidaEn ? 'Volver a repartir' : 'Repartir' }}
      </BotonBase>
      <BotonBase v-if="acciones.corregir" variante="secundario" :icono="Pencil" @click="corregir">Corregir</BotonBase>
      <BotonBase v-if="acciones.anular" variante="fantasma" :icono="Ban" @click="anulacion.abrir">Anular</BotonBase>
    </EncabezadoPagina>
    <p v-if="porQueNoCambia(jornada.situacion)" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      {{ porQueNoCambia(jornada.situacion) }}
    </p>
    <DatosDelRegistro :detalles="detallesDeLaFichaDeJornada(jornada)" />
    <AsistentesDeLaJornada
      v-if="jornada.asistentes?.length || jornada.asistentesQueNoVe"
      :asistentes="jornada.asistentes ?? []"
      :no-ve="jornada.asistentesQueNoVe"
      :unidad="jornada.unidad"
    />
    <VentanaDeAnularJornada
      v-model="anulacion.edicion.value"
      :repartida="!!jornada.repartidaEn"
      :errores="anulacion.errores.value"
      :enviando="anulacion.enviando.value"
      @cerrar="anulacion.cerrar"
      @guardar="anulacion.guardar"
    />
  </div>
</template>
