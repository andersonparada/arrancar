<script setup lang="ts">
import { Pencil, Power, PowerOff, Trash2 } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import AvisosDelPuesto from '../componentes/puestos/AvisosDelPuesto.vue';
import ConceptosDelPuestoEnFicha from '../componentes/puestos/ConceptosDelPuestoEnFicha.vue';
import OcupantesDelPuesto from '../componentes/puestos/OcupantesDelPuesto.vue';
import VentanaDeAplicarPuesto from '../componentes/puestos/VentanaDeAplicarPuesto.vue';
import { detallesDeLaFicha } from '../composables/puestos/detalles-de-puesto';
import { usarFichaDePuesto } from '../composables/puestos/usar-ficha-de-puesto';
import { VENTANAS_PLANILLA } from '../textos';

const props = defineProps<{ puestoId: string }>();

const router = useRouter();
const sesion = usarSesion();
const ficha = usarFichaDePuesto(props.puestoId);
const verMontos = sesion.puede('planilla.montos.ver');
const volver = { texto: `Volver a ${VENTANAS_PLANILLA.puestos.titulo}`, ruta: { name: 'planilla.puestos' } };

async function eliminar(): Promise<void> {
  if (await ficha.eliminar()) await router.push(volver.ruta);
}
</script>

<template>
  <p v-if="ficha.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <FichaNoEncontrada v-else-if="!ficha.puesto.value" titulo="Puesto" :volver="volver" />
  <div v-else class="space-y-4">
    <EncabezadoPagina :titulo="ficha.puesto.value.nombre" descripcion="Puesto de la empresa" :volver="volver">
      <InsigniaBase v-if="!ficha.puesto.value.activo" tono="rojo">Inactivo</InsigniaBase>
      <BotonBase
        v-permiso="'planilla.puestos.editar'"
        variante="secundario"
        :icono="Pencil"
        @click="router.push({ name: 'planilla.puestos.editar', params: { puestoId } })"
      >
        Editar
      </BotonBase>
      <template v-if="sesion.puede('planilla.puestos.editar')">
        <BotonBase v-if="ficha.puesto.value.activo" variante="secundario" :icono="PowerOff" @click="ficha.inactivar">
          Inactivar
        </BotonBase>
        <BotonBase v-else variante="secundario" :icono="Power" @click="ficha.reactivar">Reactivar</BotonBase>
      </template>
      <BotonBase v-permiso="'planilla.puestos.eliminar'" variante="peligro" :icono="Trash2" @click="eliminar">
        Eliminar
      </BotonBase>
    </EncabezadoPagina>

    <AvisosDelPuesto :avisos="ficha.avisos.value" />
    <DatosDelRegistro :detalles="detallesDeLaFicha(ficha.puesto.value, verMontos)" />
    <ConceptosDelPuestoEnFicha :puesto="ficha.puesto.value" :ver-montos="verMontos" />
    <OcupantesDelPuesto
      v-if="ficha.puedeVerOcupantes"
      :ocupantes="ficha.ocupantes.value"
      :ver-montos="verMontos"
      :puede-aplicar="ficha.puedeAplicar.value"
      :puede-ver-trabajador="sesion.puede('planilla.trabajadores.ver')"
      @aplicar="ficha.aplicar.abrir"
    />
    <VentanaDeAplicarPuesto
      v-if="ficha.puedeAplicar.value"
      v-model="ficha.aplicar.edicion.value"
      :puesto="ficha.puesto.value"
      :vigentes="ficha.ocupantes.value"
      :errores="ficha.aplicar.errores.value"
      :enviando="ficha.aplicar.enviando.value"
      @cerrar="ficha.aplicar.cerrar"
      @aplicar="ficha.aplicar.aplicar"
    />
  </div>
</template>
