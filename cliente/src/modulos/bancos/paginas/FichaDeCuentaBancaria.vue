<script setup lang="ts">
import { Pencil } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import SeccionDeChequeras from '../componentes/chequeras/SeccionDeChequeras.vue';
import SaldoDeLaCuenta from '../componentes/cuentas-bancarias/SaldoDeLaCuenta.vue';
import SeccionDeSaldoInicial from '../componentes/cuentas-bancarias/SeccionDeSaldoInicial.vue';
import { detallesDeCuentaBancaria } from '../composables/cuentas-bancarias/detalles-de-cuenta-bancaria';
import { usarFichaDeCuentaBancaria } from '../composables/cuentas-bancarias/usar-ficha-de-cuenta-bancaria';
import { VENTANAS_BANCOS } from '../textos';

const props = defineProps<{ cuentaBancariaId: string }>();

const ventana = VENTANAS_BANCOS.cuentasBancarias;
const sesion = usarSesion();
const { registro, cargando, editar } = usarFichaDeCuentaBancaria(props.cuentaBancariaId);
const volver = { texto: `Volver a ${ventana.titulo}`, ruta: { name: 'bancos.cuentas-bancarias' } };
</script>

<template>
  <div v-if="registro" class="space-y-4">
    <EncabezadoPagina :titulo="String(registro.nombre)" descripcion="Cuenta bancaria" :volver="volver">
      <InsigniaBase v-if="!registro.activo" tono="rojo">Inactivo</InsigniaBase>
      <BotonBase v-permiso="'bancos.cuentas-bancarias.editar'" variante="secundario" :icono="Pencil" @click="editar">
        Editar
      </BotonBase>
    </EncabezadoPagina>

    <TarjetaBase class="flex flex-wrap items-center justify-between gap-4">
      <SaldoDeLaCuenta :cuenta="registro" grande />
      <RouterLink
        v-permiso="'bancos.movimientos.ver'"
        :to="{ name: 'bancos.movimientos', query: { cuenta: cuentaBancariaId } }"
        class="text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
      >
        Ver movimientos
      </RouterLink>
    </TarjetaBase>

    <DatosDelRegistro :detalles="detallesDeCuentaBancaria(registro)" />

    <SeccionDeSaldoInicial :cuenta-bancaria-id="cuentaBancariaId" />

    <SeccionDeChequeras
      v-if="registro.tipo !== 'tarjeta_de_credito' && sesion.puede('bancos.chequeras.ver')"
      :cuenta-bancaria-id="cuentaBancariaId"
    />
  </div>
  <p v-else-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
</template>
