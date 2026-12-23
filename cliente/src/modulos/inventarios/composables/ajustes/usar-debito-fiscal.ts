import { ref, watch } from 'vue';
import { apiSoporteDeAjuste, type DebitoFiscal } from '../../servicios/soporte-de-ajuste.api';

/** Sin respuesta se asume el régimen general, como hace el servidor cuando no hay datos fiscales. */
const SUPUESTO: DebitoFiscal = { generaDebitoFiscal: true, sinDatosFiscales: false };

/** Si la empresa genera débito fiscal a la fecha del ajuste, para no hablarle del IVA a quien no lo lleva. */
export function usarDebitoFiscal(fecha: () => string) {
  const debito = ref<DebitoFiscal>(SUPUESTO);
  async function consultar(dia: string): Promise<void> {
    if (!dia) return;
    try {
      const respuesta = await apiSoporteDeAjuste.debitoFiscal(dia);
      if (dia === fecha()) debito.value = respuesta;
    } catch {
      // Solo cambia una ayuda: si no se puede saber, se deja el supuesto y el servidor avisa al registrar.
      debito.value = SUPUESTO;
    }
  }
  watch(fecha, consultar, { immediate: true });
  return debito;
}
