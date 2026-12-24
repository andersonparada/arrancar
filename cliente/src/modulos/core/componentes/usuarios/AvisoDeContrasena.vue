<script setup lang="ts">
import type { AvisoDeLaCuenta } from '../../servicios/avisos-de-la-cuenta.api';
import { formatearFechaHora } from '../../utilidades/formato';

defineProps<{ aviso: AvisoDeLaCuenta }>();
</script>

<template>
  <p v-if="aviso.entendidoEn">
    {{ aviso.suceso === 'fin_del_alta' ? 'Terminó el alta de su cuenta' : 'Soporte restableció una contraseña' }} el
    {{ formatearFechaHora(aviso.ocurridoEn) }}. Usuario: {{ aviso.sobre }}. Marcado como entendido el
    {{ formatearFechaHora(aviso.entendidoEn) }}. Si usted no lo marcó, o al entrar no se le pidió poner una contraseña
    nueva, alguien ya entró: cámbiela.
  </p>
  <div v-else-if="aviso.suceso === 'fin_del_alta'">
    <p class="font-semibold">Terminó el alta de su cuenta el {{ formatearFechaHora(aviso.ocurridoEn) }}</p>
    <p>
      {{ aviso.sobre }} cambió la contraseña que le puso soporte. Revise que conozca a cada persona. Sus contraseñas
      dejaron de servir. No le ponga contraseña a quien no conozca: quítele el acceso.
    </p>
  </div>
  <div v-else>
    <p class="font-semibold">Soporte restableció una contraseña el {{ formatearFechaHora(aviso.ocurridoEn) }}</p>
    <p>Usuario: {{ aviso.sobre }}. Motivo anotado: {{ aviso.motivo }}</p>
    <p>
      {{
        aviso.altaTerminadaEn
          ? `El alta terminó el ${formatearFechaHora(aviso.altaTerminadaEn)}.`
          : 'El alta de la cuenta sigue abierta.'
      }}
      <template v-if="aviso.recuperacionAnteriorEn">
        Ya hubo otra recuperación el {{ formatearFechaHora(aviso.recuperacionAnteriorEn) }}.
      </template>
    </p>
    <p>Si nadie de la empresa lo pidió, avise de inmediato a quien le instaló la aplicación.</p>
    <p>Si al entrar después de ese cambio no se le pidió poner una contraseña nueva, alguien ya entró: cámbiela.</p>
  </div>
</template>
