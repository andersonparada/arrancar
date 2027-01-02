<script setup lang="ts">
import type { AvisoDeLaCuenta } from '../../servicios/avisos-de-la-cuenta.api';
import { formatearFecha, formatearFechaHora, formatearHora } from '../../utilidades/formato';
import { conPuntoFinal } from '../../utilidades/frases';

defineProps<{ aviso: AvisoDeLaCuenta; hayOtrosUsuarios?: boolean }>();

/** La hora cierra la frase: «p. m.» ya trae su punto. */
const hora = (instante: string) => conPuntoFinal(formatearFechaHora(instante));
</script>

<template>
  <p v-if="aviso.entendidoEn">
    La contraseña de {{ aviso.sobre }} se cambió el {{ formatearFecha(aviso.ocurridoEn) }} a las
    {{ formatearHora(aviso.ocurridoEn)
    }}{{ aviso.suceso === 'fin_del_alta' ? ', al terminar el alta' : ', por soporte' }}. Se marcó como visto el
    {{ hora(aviso.entendidoEn) }} Si usted no lo marcó, o si es su usuario y al entrar no se le pidió poner una
    contraseña nueva, alguien ya entró: cambie su contraseña y avise a quien le instaló la aplicación.
  </p>
  <div v-else-if="aviso.suceso === 'fin_del_alta'">
    <p class="font-semibold">Terminó el alta de su cuenta el {{ formatearFechaHora(aviso.ocurridoEn) }}</p>
    <p>
      {{ aviso.sobre }} cambió la contraseña que le puso soporte.
      <template v-if="hayOtrosUsuarios">
        Revise que conozca a cada persona. Las contraseñas de los demás usuarios dejaron de servir. No le ponga
        contraseña a quien no conozca: quítele el acceso.
      </template>
    </p>
    <p>
      Si nadie de la empresa hizo este cambio, o si es su usuario y al entrar no se le pidió poner una contraseña nueva,
      alguien ya entró: cambie su contraseña y avise a quien le instaló la aplicación.
    </p>
  </div>
  <div v-else>
    <p class="font-semibold">Soporte restableció una contraseña el {{ formatearFechaHora(aviso.ocurridoEn) }}</p>
    <p>Usuario: {{ aviso.sobre }}. Motivo anotado: {{ aviso.motivo }}</p>
    <p>
      {{
        aviso.altaTerminadaEn
          ? `El alta terminó el ${hora(aviso.altaTerminadaEn)}`
          : 'El alta de la cuenta sigue abierta.'
      }}
      <template v-if="aviso.recuperacionAnteriorEn">
        Ya hubo otra recuperación el {{ hora(aviso.recuperacionAnteriorEn) }}
      </template>
    </p>
    <p>Si nadie de la empresa lo pidió, avise de inmediato a quien le instaló la aplicación.</p>
    <p>Si al entrar después de ese cambio no se le pidió poner una contraseña nueva, alguien ya entró: cámbiela.</p>
  </div>
</template>
