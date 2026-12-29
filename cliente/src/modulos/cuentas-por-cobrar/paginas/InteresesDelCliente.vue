<script setup lang="ts">
import { FilePlus2, FileSignature } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import ListaDeInteresesPorCargo from '../componentes/intereses/ListaDeInteresesPorCargo.vue';
import ListaDePactos from '../componentes/intereses/ListaDePactos.vue';
import VentanasDeIntereses from '../componentes/intereses/VentanasDeIntereses.vue';
import { usarInteresesDelCliente } from '../composables/intereses/usar-intereses-del-cliente';

const props = defineProps<{ clienteId: string }>();
const pantalla = usarInteresesDelCliente(() => props.clienteId);
const sesion = usarSesion();
const volver = { texto: 'Intereses por mora', ruta: { name: 'cuentas-por-cobrar.intereses' } };
</script>

<template>
  <div class="space-y-6">
    <EncabezadoPagina
      titulo="Intereses por mora del cliente"
      descripcion="Lo calculado es un estimado: no se cobra hasta que alguien lo confirma con su documento."
      :volver="volver"
    >
      <BotonBase v-if="pantalla.permisos.documentar" :icono="FilePlus2" @click="pantalla.documentacion.abrir">
        Cobrar con documento
      </BotonBase>
      <BotonBase
        v-if="pantalla.permisos.pactar"
        variante="secundario"
        :icono="FileSignature"
        @click="pantalla.pactos.registro.abrir(pantalla.referencia?.propuesta ?? null)"
      >
        Registrar pacto
      </BotonBase>
    </EncabezadoPagina>
    <p v-if="pantalla.intereses.cargando" class="text-sm text-tierra-500" role="status">Calculando…</p>
    <section v-else-if="pantalla.intereses.datos" class="space-y-3">
      <h2 class="font-semibold">
        Pendiente de cobrar al {{ formatearFecha(pantalla.intereses.datos.hasta) }}:
        {{ formatearMonto(pantalla.intereses.datos.pendiente) }} (estimado)
      </h2>
      <ListaDeInteresesPorCargo
        :cargos="pantalla.intereses.datos.cargos"
        :puede-condonar="pantalla.permisos.condonar"
        :con-sugerencia="sesion.moduloActivo('libro-de-ventas')"
        @condonar="pantalla.condonacion.abrir"
      />
    </section>
    <section class="space-y-3">
      <h2 class="font-semibold">Pactos firmados</h2>
      <ListaDePactos
        :pactos="pantalla.pactos.datos"
        :puede-terminar="pantalla.permisos.terminar"
        :maxima="pantalla.referencia?.maxima ?? null"
        @ver="pantalla.pactos.abrirDocumento"
        @terminar="pantalla.pactos.termino.abrir"
      />
    </section>
    <VentanasDeIntereses :pantalla="pantalla" />
  </div>
</template>
