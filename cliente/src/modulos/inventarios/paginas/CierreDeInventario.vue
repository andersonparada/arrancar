<script setup lang="ts">
import { CalendarCheck, CalendarClock, TriangleAlert } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import TarjetaDeCierre from '../componentes/cierres/TarjetaDeCierre.vue';
import VentanaDeRevisionDeCierre from '../componentes/cierres/VentanaDeRevisionDeCierre.vue';
import VentanaDeMotivo from '../componentes/compartido/VentanaDeMotivo.vue';
import { nombreDelMes } from '../composables/cierres/logica-de-cierre';
import { usarCierreDeInventario } from '../composables/cierres/usar-cierre-de-inventario';
import { VENTANAS_INVENTARIOS } from '../textos';

const ventana = VENTANAS_INVENTARIOS.cierres;
const router = useRouter();
const { estado, cierres, reabrible, cargando, fallo, cargar, revision, reapertura } = usarCierreDeInventario();
const verExistencias = (periodo: string) =>
  router.push({ name: 'inventarios.cierres.existencias', params: { periodo } });
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="TriangleAlert"
      titulo="No se pudo cargar el cierre de inventario"
      descripcion="No sabemos todavía qué meses están cerrados. Vuelva a intentarlo."
      role="alert"
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <template v-else>
      <TarjetaBase v-if="estado.siguienteMes" class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-xs text-tierra-500">Siguiente mes por cerrar</p>
          <p class="text-xl font-semibold">{{ nombreDelMes(estado.siguienteMes) }}</p>
        </div>
        <BotonBase
          v-permiso="'inventarios.cierres.cerrar'"
          :icono="CalendarCheck"
          @click="revision.abrir(estado.siguienteMes)"
        >
          Revisar y cerrar
        </BotonBase>
      </TarjetaBase>
      <EstadoVacio
        v-else
        :icono="CalendarClock"
        titulo="Todavía no hay un mes por cerrar"
        descripcion="El primer mes es el de la fecha de inicio de la empresa o el del primer movimiento de inventario. Registre uno de los dos y vuelva."
      />

      <h2 v-if="cierres.length" class="text-sm font-semibold text-tierra-600 dark:text-tierra-300">Meses cerrados</h2>
      <ul v-if="cierres.length" class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <li v-for="cierre in cierres" :key="cierre.periodo">
          <TarjetaDeCierre
            :cierre="cierre"
            :reabrible="cierre.periodo === reabrible"
            @ver="verExistencias(cierre.periodo)"
            @reabrir="reapertura.pedir(cierre.periodo)"
          />
        </li>
      </ul>
    </template>

    <VentanaDeRevisionDeCierre
      :abierta="revision.periodo.value !== null"
      :titulo="revision.titulo.value"
      :revision="revision.revision.value"
      :revisando="revision.revisando.value"
      :enviando="revision.enviando.value"
      @cerrar="revision.descartar"
      @confirmar="revision.cerrar"
    />
    <VentanaDeMotivo
      v-model="reapertura.edicion.value"
      :titulo="reapertura.titulo.value"
      :resumen="reapertura.resumen.value"
      texto-del-boton="Reabrir mes"
      :errores="reapertura.errores.value"
      :enviando="reapertura.enviando.value"
      @cerrar="reapertura.cerrar"
      @guardar="reapertura.guardar"
    />
  </div>
</template>
