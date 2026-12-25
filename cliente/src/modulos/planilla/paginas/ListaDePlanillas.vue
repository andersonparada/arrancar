<script setup lang="ts">
import { Inbox, Plus, SearchX, UserRoundMinus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import AvisosDeLaEmpresa from '../componentes/datos-patronales/AvisosDeLaEmpresa.vue';
import FiltrosDePlanillas from '../componentes/planillas/FiltrosDePlanillas.vue';
import VentanaDeFiniquitoNuevo from '../componentes/planillas/VentanaDeFiniquitoNuevo.vue';
import VentanaDePlanillaNueva from '../componentes/planillas/VentanaDePlanillaNueva.vue';
import { detallesDeLaTarjeta, nombreDelTipoDePlanilla } from '../composables/planillas/detalles-de-planilla';
import { NOMBRES_DE_ESTADO_DE_PLANILLA, numeroDePlanilla } from '../composables/planillas/edicion-de-planilla';
import { usarAvisoDeReserva } from '../composables/planillas/usar-aviso-de-reserva';
import { usarPlanillas } from '../composables/planillas/usar-planillas';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.planillas;
const {
  registros,
  visibles,
  filtros,
  cargando,
  grupos,
  anios,
  porEstado,
  nombreDelGrupo,
  nueva,
  finiquito,
  finiquitoHabilitado,
} = usarPlanillas();
const avisoDeReserva = usarAvisoDeReserva();
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion">
      <BotonBase
        v-if="finiquitoHabilitado"
        v-permiso="'planilla.planillas.crear'"
        variante="secundario"
        :icono="UserRoundMinus"
        @click="finiquito.abrir"
      >
        {{ ventana.nuevoFiniquito }}
      </BotonBase>
      <BotonBase v-permiso="'planilla.planillas.crear'" :icono="Plus" @click="nueva.abrir">
        {{ ventana.nueva }}
      </BotonBase>
    </EncabezadoPagina>

    <AvisosDeLaEmpresa class="mb-4" :avisos="avisoDeReserva" />

    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!registros.length"
      :icono="Inbox"
      titulo="Todavía no hay planillas"
      descripcion="Una planilla junta el pago de un grupo en un período. Antes tenga listos el grupo de pago y las personas; después use «Nueva planilla», capture las novedades y calcule."
    />
    <template v-else>
      <p
        v-if="porEstado.calculada"
        class="mb-4 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
        role="status"
      >
        {{
          porEstado.calculada === 1 ? '1 planilla está calculada' : `${porEstado.calculada} planillas están calculadas`
        }}
        y espera su aprobación.
        <button type="button" class="font-medium underline" @click="filtros.estado = 'calculada'">Ver solo esas</button>
      </p>
      <FiltrosDePlanillas v-model="filtros" :grupos="grupos" :anios="anios" />
      <EstadoVacio
        v-if="!visibles.length"
        :icono="SearchX"
        titulo="Ninguna planilla coincide"
        descripcion="Pruebe con otro grupo, estado o año."
      />
      <ul v-else class="grid gap-3 md:grid-cols-2" aria-live="polite">
        <li v-for="planilla in visibles" :key="planilla.id">
          <TarjetaDeRegistro
            :titulo="`${numeroDePlanilla(planilla)} · ${nombreDelTipoDePlanilla(planilla.tipo)}`"
            :detalles="detallesDeLaTarjeta(planilla, nombreDelGrupo(planilla.grupoDePagoId))"
            permiso="planilla.planillas.ver"
            :insignia="NOMBRES_DE_ESTADO_DE_PLANILLA[planilla.estado]"
            :destino="{ name: 'planilla.planillas.ficha', params: { planillaId: planilla.id } }"
          />
        </li>
      </ul>
    </template>

    <VentanaDePlanillaNueva
      v-model="nueva.edicion.value"
      :grupos="grupos"
      :errores="nueva.errores.value"
      :enviando="nueva.enviando.value"
      :sugiriendo="nueva.sugiriendo.value"
      @cerrar="nueva.cerrar"
      @guardar="nueva.guardar"
    />
    <VentanaDeFiniquitoNuevo
      v-model="finiquito.edicion.value"
      :grupos="grupos"
      :errores="finiquito.errores.value"
      :enviando="finiquito.enviando.value"
      @cerrar="finiquito.cerrar"
      @guardar="finiquito.guardar"
    />
  </div>
</template>
