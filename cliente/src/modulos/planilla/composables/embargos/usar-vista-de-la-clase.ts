import { ref, watch } from 'vue';
import { apiEmbargos, type VistaDeLaClase } from '../../servicios/embargos.api';

export interface ConsultaDeLaClase {
  descuentoId: string;
  alimentosAtrasadosDesde?: string | undefined;
  /** «si» o «no»; sin contestar, se mide con lo que la orden tiene. */
  indemnizacion?: 'si' | 'no' | undefined;
  /** La clase de la orden: al cambiar, se vuelve a preguntar. */
  clase?: string | undefined;
}

function supuestosDe({ alimentosAtrasadosDesde, indemnizacion }: ConsultaDeLaClase): Record<string, string> {
  return {
    ...(alimentosAtrasadosDesde ? { alimentosAtrasadosDesde } : {}),
    ...(indemnizacion ? { alcanzaIndemnizacion: String(indemnizacion === 'si') } : {}),
  };
}

/** Los cambios de clase de la orden y lo que faltó retener; `null` mientras no llega o si no se puede ver. */
export function usarVistaDeLaClase(consulta: () => ConsultaDeLaClase) {
  const vista = ref<VistaDeLaClase | null>(null);
  watch(
    () => JSON.stringify(consulta()),
    async (pedida) => {
      const actual = consulta();
      const traida = await apiEmbargos.verLaClase(actual.descuentoId, supuestosDe(actual)).catch(() => null);
      if (JSON.stringify(consulta()) === pedida) vista.value = traida;
    },
    { immediate: true },
  );
  return { vista };
}
