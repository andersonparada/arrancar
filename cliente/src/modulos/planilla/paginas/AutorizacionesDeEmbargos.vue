<script setup lang="ts">
import { ShieldCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeAutorizacion from '../componentes/embargos/TarjetaDeAutorizacion.vue';
import VentanaDeLote from '../componentes/embargos/VentanaDeLote.vue';
import VentanaDeAutorizacion from '../componentes/embargos/VentanaDeAutorizacion.vue';
import { usarAutorizaciones } from '../composables/embargos/usar-autorizaciones';
import { VENTANAS_PLANILLA } from '../textos';

const ventana = VENTANAS_PLANILLA.autorizacionesDeEmbargos;
const { filtro, solicitudes, cargando, fallo, decision, lote, lotes } = usarAutorizaciones();
const filtros = [
  { valor: 'pendientes' as const, texto: 'Por autorizar' },
  { valor: 'todas' as const, texto: 'Todas' },
];
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />
    <CampoSelector v-model="filtro" etiqueta="Mostrar" :opciones="filtros" class="max-w-xs" />
    <div v-for="grupo in lotes" :key="grupo.resolucionId" v-permiso="'planilla.embargos.autorizar'">
      <BotonBase variante="secundario" @click="lote.abrir(grupo)">
        Autorizar juntas las {{ grupo.solicitudes.length }} de
        {{ grupo.solicitudes[0]!.expediente ?? 'una resolución' }}
      </BotonBase>
    </div>
    <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="fallo" class="text-sm" role="status">No se pudo cargar. Vuelva a abrir la pantalla.</p>
    <EstadoVacio
      v-else-if="!solicitudes.length"
      :icono="ShieldCheck"
      :titulo="filtro === 'pendientes' ? 'No hay nada por autorizar' : 'Todavía no hay solicitudes'"
      descripcion="Aquí llega lo que no puede hacer una sola persona: por ejemplo, terminar una orden que tiene dinero retenido."
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="solicitud in solicitudes" :key="solicitud.id">
        <TarjetaDeAutorizacion :solicitud="solicitud" @ver="decision.ver(solicitud.id)" />
      </li>
    </ul>
    <VentanaDeAutorizacion :pantalla="decision" />
    <VentanaDeLote :pantalla="lote" />
  </div>
</template>
