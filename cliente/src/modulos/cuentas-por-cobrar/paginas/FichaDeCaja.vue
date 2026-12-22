<script setup lang="ts">
import { Pencil, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import UsuariosConAccesoDeCaja from '../componentes/cajas/UsuariosConAccesoDeCaja.vue';
import { detallesDeCaja } from '../composables/cajas/detalles-de-caja';
import { usarFichaDeCaja } from '../composables/cajas/usar-ficha-de-caja';
import { usarUsuariosDeCaja } from '../composables/cajas/usar-usuarios-de-caja';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const props = defineProps<{ cajaId: string }>();

const ventana = VENTANAS_CUENTAS_POR_COBRAR.cajas;
const { registro, cargando, editar, eliminar } = usarFichaDeCaja(props.cajaId);
const { datos: usuarios, cargando: cargandoUsuarios } = usarUsuariosDeCaja(props.cajaId);
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'cuentas-por-cobrar.cajas' } };
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina :titulo="registro.nombre" descripcion="Caja" :volver="volver">
      <InsigniaBase v-if="registro.clase === 'directa'" tono="trigo">Venta directa</InsigniaBase>
      <InsigniaBase v-if="!registro.activa" tono="rojo">Inactiva</InsigniaBase>
      <BotonBase v-permiso="'cuentas-por-cobrar.cajas.editar'" variante="secundario" :icono="Pencil" @click="editar">
        Editar
      </BotonBase>
      <template v-if="registro.clase !== 'directa'">
        <BotonBase
          v-permiso="'cuentas-por-cobrar.cajas.eliminar'"
          variante="fantasma"
          :icono="Trash2"
          @click="eliminar"
        >
          Eliminar
        </BotonBase>
      </template>
    </EncabezadoPagina>

    <p v-if="registro.clase === 'directa'" class="text-sm text-tierra-600 dark:text-tierra-300">
      Es la caja para vender sin turno: todos los usuarios con permiso la ven. Solo se le cambian la bodega y la
      localidad.
    </p>
    <DatosDelRegistro :detalles="detallesDeCaja(registro)" />
    <UsuariosConAccesoDeCaja
      v-if="registro.clase !== 'directa'"
      v-permiso="'cuentas-por-cobrar.cajas.asignar'"
      :usuarios="usuarios"
      :cargando="cargandoUsuarios"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
  <FichaNoEncontrada v-else titulo="Caja" :volver="volver" />
</template>
