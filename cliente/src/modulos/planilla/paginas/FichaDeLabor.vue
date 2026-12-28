<script setup lang="ts">
import { Pencil, Plus, Power, PowerOff, Tags, Trash2 } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaDeForma from '../componentes/labores/TarjetaDeForma.vue';
import VentanasDeLaLabor from '../componentes/labores/VentanasDeLaLabor.vue';
import { detallesDeLaFicha } from '../composables/labores/detalles-de-labor';
import { usarFichaDeLabor } from '../composables/labores/usar-ficha-de-labor';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ laborId: string }>();
const ventana = VENTANAS_PLANILLA.labores;
const puedeCrear = usarSesion().puede('planilla.labores.crear');
const ficha = usarFichaDeLabor(props.laborId);
const { labor, cargando, ventanaDeForma, conGanado } = ficha;
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'planilla.labores' } };
</script>

<template>
  <p v-if="cargando && !labor" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!labor" titulo="Labor" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="labor.nombre" descripcion="El precio es solo salario." :volver="volver">
      <InsigniaBase v-if="!labor.activo" tono="rojo">Inactiva</InsigniaBase>
      <span v-permiso="'planilla.labores.editar'" class="contents">
        <BotonBase variante="secundario" :icono="Pencil" @click="ficha.ventanaDeLabor.abrir(labor)">Editar</BotonBase>
        <BotonBase variante="secundario" :icono="labor.activo ? PowerOff : Power" @click="ficha.cambiarEstado">
          {{ labor.activo ? 'Inactivar' : 'Reactivar' }}
        </BotonBase>
      </span>
      <BotonBase v-permiso="'planilla.labores.eliminar'" variante="peligro" :icono="Trash2" @click="ficha.eliminar">
        Eliminar
      </BotonBase>
    </EncabezadoPagina>

    <DatosDelRegistro :detalles="detallesDeLaFicha(labor, conGanado)" />

    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-semibold">Cómo se paga</h2>
      <BotonBase v-if="labor.formas.length && puedeCrear" :icono="Plus" @click="ventanaDeForma.abrir(null)">
        Agregar forma de pago
      </BotonBase>
    </div>
    <EstadoVacio
      v-if="!labor.formas.length"
      :icono="Tags"
      titulo="Falta decir cómo se paga"
      descripcion="Por día, por hora o a destajo."
      :accion="puedeCrear ? 'Agregar forma de pago' : undefined"
      pedir-a="cuenta"
      @accion="ventanaDeForma.abrir(null)"
    />
    <ul v-else class="grid gap-3 md:grid-cols-2">
      <li v-for="forma in labor.formas" :key="forma.id">
        <TarjetaDeForma
          :forma="forma"
          @precio="ficha.ponerPrecio(forma)"
          @historial="ficha.historial.abrir(forma)"
          @editar="ventanaDeForma.abrir(forma)"
          @estado="ficha.cambiarEstadoDeForma(forma)"
          @eliminar="ficha.eliminarForma(forma)"
        />
      </li>
    </ul>

    <VentanasDeLaLabor
      :labor="ficha.ventanaDeLabor"
      :forma="ventanaDeForma"
      :precio="ficha.ventanaDePrecio"
      :historial="ficha.historial"
    />
  </div>
</template>
