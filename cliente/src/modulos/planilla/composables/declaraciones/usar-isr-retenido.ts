import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiIsrRetenido } from '../../servicios/declaraciones.api';
import type { AvisoDeDeclaracion, IsrDelMes, PagoDeIsr } from '../../servicios/declaraciones.tipos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarAnulacionDePago } from '../pagos/usar-anulacion-de-pago';
import { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { accionesDelIsr } from './acciones-de-declaracion';
import { entradaDelMes, mesAnteriorA, mesDesdeLaEntrada } from './mes-de-declaracion';
import { CONSECUENCIAS_DE_ANULAR_EL_PAGO_DE_ISR, resumenDePagar } from './resumenes-de-declaracion';
import { usarPagoABanco } from './usar-pago-a-banco';
import { usarPermisosDeDeclaraciones } from './usar-permisos-de-declaraciones';

const SIN_PAGOS: PagoDeIsr[] = [];

/** El mes elegido (por omisión el pasado, que es el que toca pagar), su ISR y el historial de pagos. */
function usarConsultaDelIsr() {
  const mes = ref(entradaDelMes(mesAnteriorA(fechaDeHoy())));
  const mesElegido = computed(() => mesDesdeLaEntrada(mes.value));
  const delMes = usarCarga(
    async () => (mesElegido.value ? await apiIsrRetenido.delMes(mesElegido.value) : null),
    null as IsrDelMes | null,
    'No se pudo consultar el ISR retenido del mes.',
  );
  const historial = usarCarga(() => apiIsrRetenido.listar(), SIN_PAGOS, 'No se pudieron cargar los pagos del ISR.');
  const recargar = async (): Promise<void> => {
    await Promise.all([delMes.cargar(), historial.cargar()]);
  };
  return { mes, mesElegido, delMes, historial, recargar };
}

type Consulta = ReturnType<typeof usarConsultaDelIsr>;

/** Pagar el ISR del mes a la SAT; lo que avisa Bancos al pagar se guarda para mostrarlo junto al mes. */
function usarPagoDelIsr(consulta: Consulta, medios: ReturnType<typeof usarMediosDePago>) {
  const { mesElegido, delMes } = consulta;
  const avisos = ref<AvisoDeDeclaracion[]>([]);
  watch(mesElegido, () => (avisos.value = []));
  const pago = usarPagoABanco({
    medios,
    resumen: (cuenta) =>
      resumenDePagar({
        destino: 'de ISR retenido a la SAT',
        mes: mesElegido.value,
        monto: delMes.datos.value!.retenido,
        cuenta,
        antes: delMes.datos.value!.avisos.find(({ codigo }) => codigo === 'isr_pagado_en_otro_mes')?.detalle,
      }),
    enviar: (datos) => apiIsrRetenido.pagar({ ...datos, mes: mesElegido.value }),
    exito: 'ISR pagado a la SAT.',
    alTerminar: async (pagado) => {
      avisos.value = pagado.avisos;
      await consulta.recargar();
    },
  });
  return { pago, avisos };
}

/** El ISR retenido de un mes: cuánto es, si ya se pagó a la SAT, pagarlo y anular el pago. */
export function usarIsrRetenido() {
  const consulta = usarConsultaDelIsr();
  const { delMes, historial } = consulta;
  const medios = usarMediosDePago();
  const permisos = usarPermisosDeDeclaraciones(medios.bancosActivo && medios.puedeVerCuentas);
  watch(consulta.mesElegido, delMes.cargar);
  const pago = usarPagoDelIsr(consulta, medios);
  const anulacion = usarAnulacionDePago({
    enviar: (datos) => apiIsrRetenido.anular(delMes.datos.value!.pago!.id, datos),
    exito: 'Pago anulado: el ISR del mes vuelve a quedar por pagar.',
    alTerminar: consulta.recargar,
  });

  return {
    mes: consulta.mes,
    isr: delMes.datos,
    cargando: delMes.cargando,
    pagos: historial.datos,
    medios,
    acciones: computed(() => (delMes.datos.value ? accionesDelIsr(delMes.datos.value, permisos) : null)),
    consecuenciasDeAnular: CONSECUENCIAS_DE_ANULAR_EL_PAGO_DE_ISR,
    avisosDelPago: pago.avisos,
    pago: pago.pago,
    anulacion,
  };
}
