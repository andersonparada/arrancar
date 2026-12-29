import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { computed, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import { aplicarAlMasViejo, type EdicionDeCobro, type ResumenDelCobro } from './edicion-de-cobro';
import { netoDelCargo, retenidoPorCargo, textoDelNeto } from './neto-de-retencion';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';

interface DatosDeMontos {
  edicion: EdicionDeCobro;
  cuenta: { cargos: { value: CargoParaCobrar[] }; retenciones: { value: RetencionPorDescontar[] } };
  resumen: { value: ResumenDelCobro };
  /** Solo con el interés por mora encendido: en qué orden repartir. */
  prioridades?: { value: Record<string, number> };
}

/** Lo que las retenciones bajan de cada factura, los montos que puso el sistema y «Repartir desde la más vieja». */
export function usarMontosDelCobro({ edicion, cuenta, resumen, prioridades }: DatosDeMontos) {
  const avisos = usarAvisos();
  const retenidos = computed(() => retenidoPorCargo(edicion, cuenta.retenciones.value, cuenta.cargos.value));

  function seguirLaRetencion(): void {
    const aplicado = { ...edicion.aplicado };
    for (const cargo of cuenta.cargos.value) {
      if (edicion.automaticos.includes(cargo.id)) aplicado[cargo.id] = textoDelNeto(cargo, retenidos.value[cargo.id]);
    }
    edicion.aplicado = aplicado;
  }
  watch(() => JSON.stringify(retenidos.value), seguirLaRetencion);

  function repartir(): void {
    if (resumen.value.recibidoCentavos <= 0) {
      const malEscrito = errorDeMonto(edicion.monto);
      return avisos.error(malEscrito ?? 'Escriba primero el monto recibido y después reparta.');
    }
    const netos = cuenta.cargos.value.map((cargo) => ({
      ...cargo,
      saldo: centavosATexto(netoDelCargo(cargo, retenidos.value[cargo.id])),
    }));
    edicion.aplicado = aplicarAlMasViejo(netos, resumen.value.recibidoCentavos, prioridades?.value);
    edicion.automaticos = netos.filter(({ id, saldo }) => edicion.aplicado[id] === saldo).map(({ id }) => id);
  }

  return { retenidos, repartir };
}
