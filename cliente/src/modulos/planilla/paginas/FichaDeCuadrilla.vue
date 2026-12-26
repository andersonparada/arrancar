<script setup lang="ts">
import { Archive, ArchiveRestore, Pencil, Trash2, TriangleAlert } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import HorarioCorto from '../componentes/horarios/HorarioCorto.vue';
import JornadasDeLaCuadrilla from '../componentes/cuadrillas/JornadasDeLaCuadrilla.vue';
import VentanaDeVigencia from '../componentes/cuadrillas/VentanaDeVigencia.vue';
import { detallesDeLaFichaDeCuadrilla, textoDeAviso } from '../composables/cuadrillas/detalles-de-cuadrilla';
import { usarFichaDeCuadrilla } from '../composables/cuadrillas/usar-ficha-de-cuadrilla';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ cuadrillaId: string }>();
const veHorarios = usarSesion().puede('planilla.horarios-cortos.ver');
const router = useRouter();
const { cuadrilla, cargando, verMontos, veJornadas, vigencia, eliminar } = usarFichaDeCuadrilla(props.cuadrillaId);
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.cuadrillas.titulo}`, ruta: { name: 'planilla.cuadrillas' } };
const editar = () => router.push({ name: 'planilla.cuadrillas.editar', params: { cuadrillaId: props.cuadrillaId } });

async function eliminarYVolver(): Promise<void> {
  if (await eliminar()) await router.push(volver.ruta);
}
</script>

<template>
  <p v-if="cargando && !cuadrilla" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!cuadrilla" titulo="Cuadrilla" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="cuadrilla.nombre" :volver="volver">
      <InsigniaBase v-if="cuadrilla.estado === 'cerrada'" tono="rojo">Cerrada</InsigniaBase>
      <BotonBase v-permiso="'planilla.cuadrillas.editar'" variante="secundario" :icono="Pencil" @click="editar">
        Editar
      </BotonBase>
      <span v-permiso="'planilla.cuadrillas.editar'" class="contents">
        <BotonBase
          v-if="cuadrilla.estado === 'abierta'"
          variante="secundario"
          :icono="Archive"
          @click="vigencia.abrirCierre"
        >
          Cerrar
        </BotonBase>
        <BotonBase v-else variante="secundario" :icono="ArchiveRestore" @click="vigencia.abrirReapertura">
          Reabrir
        </BotonBase>
      </span>
      <span v-if="cuadrilla.ultimaJornada === null" v-permiso="'planilla.cuadrillas.eliminar'" class="contents">
        <BotonBase variante="fantasma" :icono="Trash2" @click="eliminarYVolver">Eliminar</BotonBase>
      </span>
    </EncabezadoPagina>

    <ul v-if="cuadrilla.avisos.length" class="space-y-2">
      <li
        v-for="aviso in cuadrilla.avisos"
        :key="aviso"
        class="flex gap-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
      >
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {{ textoDeAviso(aviso, cuadrilla.motivosDeIntermediario, cuadrilla.faltaParaElPlazo) }}
      </li>
    </ul>
    <DatosDelRegistro :detalles="detallesDeLaFichaDeCuadrilla(cuadrilla, verMontos)" />
    <HorarioCorto v-if="veHorarios && cuadrilla.clase === 'propia'" :cuadrilla-id="cuadrilla.id" />
    <JornadasDeLaCuadrilla
      v-if="veJornadas"
      :cuadrilla-id="cuadrilla.id"
      :contratista="cuadrilla.clase === 'contratista'"
    />
    <VentanaDeVigencia
      v-model="vigencia.edicion.value"
      :nombre="cuadrilla.nombre"
      :sin-repartir="cuadrilla.jornadasSinRepartir"
      :errores="vigencia.errores.value"
      :enviando="vigencia.enviando.value"
      @cerrar="vigencia.cancelar"
      @guardar="vigencia.guardar"
    />
  </div>
</template>
