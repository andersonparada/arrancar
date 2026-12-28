<script setup lang="ts">
import { Gift, SearchX } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { AYUDA_PLANILLA } from '../ayuda';
import BarraDePreparar from '../componentes/prestaciones/BarraDePreparar.vue';
import FiltrosDelBono from '../componentes/prestaciones/FiltrosDelBono.vue';
import GrupoDelBono from '../componentes/prestaciones/GrupoDelBono.vue';
import PersonasFueraDelBono from '../componentes/prestaciones/PersonasFueraDelBono.vue';
import VentanaDePrepararBono from '../componentes/prestaciones/VentanaDePrepararBono.vue';
import { usarBono14 } from '../composables/prestaciones/usar-bono-14';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.bono14;
const bono = usarBono14();
const { periodo, periodos, filtro, resumen, cargando, fallo, cuentas, grupos } = bono;
const { fuera, total, puedePreparar, preparacion } = bono;
const verFicha = usarSesion().puede('planilla.trabajadores.ver');
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :ayuda="AYUDA_PLANILLA.bono14" />
    <CampoSelector v-model="periodo" class="max-w-xs" etiqueta="Período" :opciones="periodos" />

    <p v-if="cargando && !resumen" class="text-sm text-tierra-500" role="status">Calculando…</p>
    <p v-else-if="fallo || !resumen || !cuentas" class="text-sm" role="alert">
      No se pudo calcular. Vuelva a abrir la pantalla.
    </p>
    <EstadoVacio
      v-else-if="!cuentas.todas && !resumen.grupos.length"
      :icono="Gift"
      titulo="Nadie tiene Bono 14 en este período"
      descripcion="Entran quienes seguían trabajando el 30 de junio. Revise que las personas tengan su relación y su grupo de pago, o elija otro período."
    />
    <template v-else>
      <FiltrosDelBono v-model="filtro" :cuentas="cuentas" />
      <EstadoVacio
        v-if="!grupos.length && !(filtro === 'no_entran' && fuera.length)"
        :icono="SearchX"
        titulo="Nadie en esta situación"
        descripcion="Toque «Todas» para verlas."
      />
      <GrupoDelBono v-for="grupo in grupos" :key="grupo.grupoDePagoId" :grupo="grupo" :ver-ficha="verFicha" />
      <PersonasFueraDelBono
        v-if="fuera.length && (filtro === 'todas' || filtro === 'no_entran')"
        :personas="fuera"
        :ver-ficha="verFicha"
      />
      <BarraDePreparar :resumen="resumen" :total="total" :puede="puedePreparar" @preparar="preparacion.abrir" />
      <VentanaDePrepararBono
        v-model="preparacion.edicion.value"
        :resumen="resumen"
        :errores="preparacion.errores.value"
        :enviando="preparacion.enviando.value"
        @cerrar="preparacion.cerrar"
        @guardar="preparacion.guardar"
      />
    </template>
  </div>
</template>
