<script setup lang="ts">
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarPapelesDeDevolucion } from '../../composables/saldos/usar-papeles-de-devolucion';
import type { Devolucion } from '../../servicios/tipos-de-saldos';
import HojaDeConstancia from './HojaDeConstancia.vue';

/** La constancia para firmar y la marca «Hoja firmada archivada» de una devolución. */
const props = defineProps<{ devolucion: Devolucion; puedeMarcar: boolean; alCambiar: () => Promise<void> }>();
const papeles = usarPapelesDeDevolucion(() => props.devolucion.id, props.alCambiar);
const { hoja, ocupado, empresa } = papeles;
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase class="space-y-3 print:hidden">
      <h2 class="font-semibold">Hoja para firmar</h2>
      <p class="text-sm" role="status">
        {{
          devolucion.hojaArchivadaEn
            ? `Hoja firmada archivada el ${formatearFecha(devolucion.hojaArchivadaEn.slice(0, 10))}` +
              (devolucion.hojaArchivadaPorNombre ? ` por ${devolucion.hojaArchivadaPorNombre}.` : '.')
            : 'Todavía no se ha anotado la hoja firmada como archivada.'
        }}
      </p>
      <div class="flex flex-wrap gap-2">
        <BotonBase variante="secundario" :icono="Printer" :cargando="ocupado" @click="papeles.abrir">
          Ver la constancia
        </BotonBase>
        <BotonBase
          v-if="puedeMarcar && (devolucion.estado === 'vigente' || devolucion.hojaArchivadaEn)"
          variante="secundario"
          :deshabilitado="ocupado"
          @click="papeles.marcar(devolucion)"
        >
          {{ devolucion.hojaArchivadaEn ? 'Quitar la marca' : 'Hoja firmada archivada' }}
        </BotonBase>
      </div>
    </TarjetaBase>
    <template v-if="hoja">
      <div class="flex justify-end gap-2 print:hidden">
        <BotonBase variante="secundario" @click="papeles.cerrar">Cerrar</BotonBase>
        <BotonBase :icono="Printer" @click="papeles.imprimir">Imprimir</BotonBase>
      </div>
      <HojaDeConstancia :hoja="hoja" :empresa="empresa" />
    </template>
  </div>
</template>
