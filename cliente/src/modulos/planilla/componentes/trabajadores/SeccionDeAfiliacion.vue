<script setup lang="ts">
import { ClipboardCheck, IdCard, ShieldCheck } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { detallesDeLaAfiliacion } from '../../composables/trabajadores/detalles-de-trabajador';
import type { Trabajador } from '../../servicios/trabajadores.api';

/** La afiliación al IGSS y, si faltan datos de la persona, el acceso a completarlos. */
const props = defineProps<{ trabajador: Trabajador; puedeEditar: boolean }>();
defineEmits<{ cambiar: []; completar: [] }>();

const router = useRouter();
const sesion = usarSesion();
// El DPI es de la persona en el directorio: lo anota quien edita contactos, aunque no edite trabajadores.
const puedeAnotarDpi = computed(
  () => props.trabajador.datosIncompletos && !props.trabajador.tieneDpi && sesion.puede('terceros.editar'),
);
const loQueFalta = computed(() => {
  const { tieneDpi, fechaDeNacimiento } = props.trabajador;
  return [!tieneDpi && 'su DPI', !fechaDeNacimiento && 'su fecha de nacimiento'].filter(Boolean).join(' y ');
});

function anotarDpi(): void {
  const ruta = { name: 'clientes.editar', params: { terceroId: props.trabajador.terceroId } };
  void router.push({ ...ruta, query: { soloDatos: '1' } });
}
</script>

<template>
  <TarjetaBase>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2 class="text-base font-semibold">Seguro social (IGSS)</h2>
        <InsigniaBase :tono="trabajador.afiliadoIgss ? 'campo' : 'rojo'">
          {{ trabajador.afiliadoIgss ? 'Afiliado' : 'Sin IGSS' }}
        </InsigniaBase>
        <InsigniaBase v-if="trabajador.datosIncompletos" tono="trigo">Datos incompletos</InsigniaBase>
      </div>
      <div v-if="puedeEditar || puedeAnotarDpi" class="flex flex-wrap gap-2">
        <BotonBase v-if="puedeAnotarDpi" variante="secundario" :icono="IdCard" @click="anotarDpi">
          Anotar su DPI
        </BotonBase>
        <BotonBase
          v-if="puedeEditar && trabajador.datosIncompletos"
          variante="secundario"
          :icono="ClipboardCheck"
          @click="$emit('completar')"
        >
          Completar datos
        </BotonBase>
        <BotonBase v-if="puedeEditar" variante="secundario" :icono="ShieldCheck" @click="$emit('cambiar')">
          Cambiar afiliación
        </BotonBase>
      </div>
    </div>
    <p v-if="trabajador.datosIncompletos && loQueFalta" class="mt-2 text-sm">Falta {{ loQueFalta }}.</p>
    <dl class="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      <div v-for="detalle in detallesDeLaAfiliacion(trabajador)" :key="detalle.etiqueta" class="min-w-0">
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
  </TarjetaBase>
</template>
