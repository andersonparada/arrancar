<script setup lang="ts">
import { computed, ref } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisosDeLibros from '../componentes/AvisosDeLibros.vue';
import CamposDelInicio from '../componentes/CamposDelInicio.vue';
import PanelDeAperturas from '../componentes/PanelDeAperturas.vue';
import PanelDeMarcos from '../componentes/PanelDeMarcos.vue';
import { usarAperturas } from '../composables/usar-aperturas';
import { usarAvisosDeLibros } from '../composables/usar-avisos-de-libros';
import { usarInicio } from '../composables/usar-inicio';
import { usarMarcos } from '../composables/usar-marcos';
import { VENTANAS_CONTABILIDAD } from '../textos';

const sesion = usarSesion();
const librosAtrasados = usarAvisosDeLibros();
const motivo = ref('');
const i = usarInicio(motivo);
const puedeEditar = computed(() => sesion.puede('contabilidad.inicio.editar'));
const esNuevo = computed(() => i.datos.value.inicio === null);
const inicioGuardado = computed(() => i.datos.value.inicio);
const ap = usarAperturas({ fecha: () => i.formulario.value.fecha, motivo }, inicioGuardado, i.cargar);
const marcos = usarMarcos(inicioGuardado);
const fechaDeLaPartida = computed(() =>
  sesion.puede('contabilidad.partidas.crear') ? (inicioGuardado.value?.fecha ?? null) : null,
);
</script>

<template>
  <div>
    <EncabezadoPagina
      :titulo="VENTANAS_CONTABILIDAD.inicio.titulo"
      :descripcion="
        esNuevo && !i.cargando.value && !i.fallo.value
          ? 'Todavía no se inicia la contabilidad de esta empresa. Elija desde cuándo y cómo se escriben los códigos.'
          : VENTANAS_CONTABILIDAD.inicio.descripcion
      "
    >
      <RouterLink
        v-if="!esNuevo && sesion.puede('contabilidad.cuentas.ver')"
        :to="{ name: 'contabilidad.nomenclatura' }"
        class="rounded-lg px-4 py-2.5 text-sm font-medium text-campo-700 ring-1 ring-tierra-200 hover:bg-tierra-100 dark:text-campo-300 dark:ring-tierra-700 dark:hover:bg-tierra-800"
      >
        Ir a la nomenclatura
      </RouterLink>
    </EncabezadoPagina>

    <AvisosDeLibros :avisos="librosAtrasados.avisos.value" />
    <EstadoVacio
      v-if="!i.cargando.value && i.fallo.value"
      :icono="TriangleAlert"
      titulo="No se pudo traer el inicio de la contabilidad"
      descripcion="Revise su conexión e intente de nuevo. Mientras no se traiga, no se puede editar para no pisar lo guardado."
    >
      <BotonBase @click="i.cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <TarjetaBase v-else-if="!i.cargando.value" class="max-w-3xl">
      <p v-if="!puedeEditar" role="status" class="mb-4 rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
        Solo puede ver. Para llenarlo hace falta el permiso «Iniciar la contabilidad y cambiar su fecha, máscara de
        códigos y firmantes»: pídalo a quien administra los usuarios.
      </p>
      <form id="form-inicio" novalidate @submit.prevent="i.guardar">
        <CamposDelInicio
          v-model="i.formulario.value"
          :puede-editar="puedeEditar"
          :mascara-fija="i.datos.value.hayCuentas"
          :aviso-de-mascara="i.avisoMascara.value"
          :aviso-del-contador="i.avisoContador.value"
          :errores="i.errores.value"
        />
        <div v-if="puedeEditar" class="mt-6 flex justify-end">
          <BotonBase tipo="submit" :cargando="i.enviando.value" :deshabilitado="!i.puedeGuardar.value">
            {{ esNuevo ? 'Iniciar la contabilidad' : 'Guardar cambios' }}
          </BotonBase>
        </div>
      </form>
    </TarjetaBase>
    <PanelDeAperturas
      v-if="!i.cargando.value && !i.fallo.value"
      v-model:motivo="motivo"
      :vista="ap.vista.value"
      :cargando="ap.cargando.value"
      :fallo="ap.fallo.value"
      :avisos="ap.avisosDeLaApertura.value"
      :armada="!!inicioGuardado?.iniciadaEn"
      :puede-armar="ap.puedeArmar.value"
      :espera-la-carga="ap.esperaLaCarga.value"
      :armando="ap.armando.value"
      :fecha-de-la-partida="fechaDeLaPartida"
      @armar="ap.armar"
      @reintentar="ap.traer"
    />
    <PanelDeMarcos
      v-if="!i.cargando.value && !i.fallo.value && !esNuevo"
      v-model="marcos.formulario.value"
      v-bind="marcos.panel.value"
      :puede-editar="puedeEditar"
      @guardar="marcos.guardar"
      @reintentar="marcos.reintentar"
    />
  </div>
</template>
