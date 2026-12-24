<script setup lang="ts">
import { computed, reactive } from 'vue';
import { LockOpen, Store, Wallet } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { opcionesDeRegistros } from '@/modulos/core/utilidades/edicion';
import AccionesDelTurno from '../componentes/AccionesDelTurno.vue';
import ListasDelTurno from '../componentes/ListasDelTurno.vue';
import ResumenDelCierre from '../componentes/ResumenDelCierre.vue';
import ResumenDelTurno from '../componentes/ResumenDelTurno.vue';
import SeccionEnTransito from '../componentes/SeccionEnTransito.vue';
import VentanasDeLaCaja from '../componentes/VentanasDeLaCaja.vue';
import { cierreALaVista } from '../composables/resumen-del-cierre';
import { usarCaja } from '../composables/usar-caja';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

/** El turno de una caja: lo que se espera, los movimientos de dinero, el arqueo y el cierre. */
const caja = reactive(usarCaja());
const bancosActivo = usarSesion().moduloActivo('bancos');
const textos = VENTANAS_CUENTAS_POR_COBRAR.caja;
const opcionesDeCajas = computed(() => opcionesDeRegistros(caja.datos.cajas, (c) => c.nombre, true));
const cierre = computed(() => cierreALaVista(caja.arqueo.cierreReciente, caja.datos));
const cajaElegida = computed({
  get: () => caja.datos.cajaId,
  set: (id) => void caja.datos.elegirCaja(id),
});
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <p
      v-if="caja.datos.cargando && !caja.datos.cajas.length"
      class="text-tierra-600 dark:text-tierra-300"
      role="status"
    >
      Cargando la caja…
    </p>
    <div v-else-if="caja.datos.fallo || caja.datos.falloDeCajas" class="space-y-3" role="alert">
      <p>No se pudo cargar la caja. Revise su conexión.</p>
      <BotonBase variante="secundario" @click="caja.datos.reintentar()">Reintentar</BotonBase>
    </div>
    <EstadoVacio
      v-else-if="!caja.datos.cajas.length"
      :icono="Store"
      titulo="No tiene una caja con turnos"
      descripcion="Pida a quien administra el sistema que registre una caja y le dé acceso a ella."
    />
    <div v-else class="space-y-8">
      <CampoSelector
        v-if="caja.datos.cajas.length > 1"
        v-model="cajaElegida"
        etiqueta="Caja"
        :opciones="opcionesDeCajas"
        requerido
      />
      <ResumenDelCierre v-if="cierre" :cierre="cierre" />
      <EstadoVacio
        v-if="!caja.datos.cajaId"
        :icono="Wallet"
        titulo="Elija una caja"
        descripcion="Verá su turno abierto, sus movimientos y su arqueo."
      />
      <p
        v-else-if="caja.datos.cargando && !caja.datos.turno"
        class="text-tierra-600 dark:text-tierra-300"
        role="status"
      >
        Cargando el turno…
      </p>
      <EstadoVacio
        v-else-if="!caja.datos.turno"
        :icono="LockOpen"
        titulo="Esta caja no tiene un turno abierto"
        descripcion="Cuando se abra un turno podrá registrar movimientos, hacer arqueos y cerrarlo."
      >
        <BotonBase
          v-if="caja.datos.turnoParaReabrir && caja.permisos.reabrir"
          variante="secundario"
          @click="caja.motivo.reabrirTurno(caja.datos.turnoParaReabrir)"
        >
          Reabrir el turno {{ caja.datos.turnoParaReabrir.numero }}
        </BotonBase>
      </EstadoVacio>
      <template v-else>
        <ResumenDelTurno :turno="caja.datos.turno" :resumen="caja.datos.resumen" />
        <AccionesDelTurno
          :turno-id="caja.datos.turno.id"
          :cierre-hecho="caja.datos.cierreHecho"
          :cerrando="caja.arqueo.cerrando"
          :sin-catalogos="caja.datos.catalogos.faltan"
          @movimiento="caja.movimiento.abrir($event)"
          @arqueo="caja.arqueo.abrir('parcial')"
          @contar-y-cerrar="caja.arqueo.abrir('de_cierre')"
          @cerrar="caja.datos.cierreHecho && caja.arqueo.cerrarTurno(caja.datos.cierreHecho)"
        />
        <ListasDelTurno
          :movimientos="caja.datos.movimientos"
          :arqueos="caja.datos.arqueos"
          :medios="caja.datos.catalogos.medios"
          :puede-ver-movimientos="caja.permisos.verMovimientos"
          :puede-ver-arqueos="caja.permisos.verArqueos"
          :puede-anular-movimientos="caja.permisos.anularMovimientos"
          :puede-anular-arqueos="caja.permisos.anularArqueos"
          @anular-movimiento="caja.motivo.anularMovimiento($event)"
          @anular-arqueo="caja.motivo.anularArqueo($event)"
        />
      </template>
      <SeccionEnTransito
        :movimientos="caja.datos.enTransito"
        :puede-confirmar="caja.permisos.confirmar"
        :bancos-activo="bancosActivo"
        @aceptar="caja.transito.aceptar($event)"
        @rechazar="caja.transito.rechazar($event)"
      />
    </div>
    <VentanasDeLaCaja :caja="caja" />
  </div>
</template>
