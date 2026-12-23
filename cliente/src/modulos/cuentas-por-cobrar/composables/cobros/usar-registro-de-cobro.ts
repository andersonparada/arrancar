import { ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCobros } from '../../servicios/cobros.api';
import type {
  CargoParaCobrar,
  ClienteParaCobrar,
  CobroConDetalle,
  CuentaParaDepositar,
  RetencionPorDescontar,
} from '../../servicios/tipos-de-cobros';
import type { EdicionDeCobro, ResumenDelCobro } from './edicion-de-cobro';
import { solicitudDeCobro } from './edicion-de-cobro';
import { conCargosDeRetencion } from './cargo-de-la-retencion';
import { erroresDelCobro } from './errores-del-cobro';
import { resumenDeConfirmacion } from './resumen-del-cobro';

interface Elegibles {
  clientes: Ref<ClienteParaCobrar[]>;
  cuentas: Ref<CuentaParaDepositar[]>;
  cargos: Ref<CargoParaCobrar[]>;
  retenciones: Ref<RetencionPorDescontar[]>;
  fallo: Ref<string | null>;
  resumen: ComputedRef<ResumenDelCobro>;
  diferencias: ComputedRef<{ cargoId: string; monto: string }[]>;
}

/** El texto de confirmación con los nombres que el usuario eligió (cliente y cuenta). */
function mensajeDeConfirmacion(
  edicion: EdicionDeCobro,
  { clientes, cuentas, resumen, diferencias }: Elegibles,
): string {
  return resumenDeConfirmacion(edicion, resumen.value, {
    diferencias: diferencias.value,
    cliente: clientes.value.find(({ id }) => id === edicion.clienteId)?.nombre ?? '',
    cuenta: cuentas.value.find(({ id }) => id === edicion.cuentaBancariaId)?.nombre ?? null,
    facturas: Object.keys(edicion.aplicado).filter((id) => edicion.aplicado[id]).length,
    retenciones: edicion.retencionesNuevas.length + edicion.retencionesElegidas.length,
  });
}

const erroresDeLoElegido = (edicion: EdicionDeCobro, { cargos, fallo, retenciones }: Elegibles) =>
  erroresDelCobro(edicion, cargos.value, { fallaLaCuenta: fallo.value !== null, retenciones: retenciones.value });

/** Revisar lo escrito, confirmar con el resumen de lo que va a pasar y enviar; los errores del servidor vuelven a su campo. */
export function usarRegistroDeCobro(edicion: EdicionDeCobro, elegibles: Elegibles) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<CobroConDetalle | null>(null);

  async function registrar(): Promise<boolean> {
    errores.value = erroresDeLoElegido(edicion, elegibles);
    if (Object.keys(errores.value).length > 0) return false;
    const aceptado = await avisos.confirmar({
      titulo: 'Confirmar el cobro',
      mensaje: mensajeDeConfirmacion(edicion, elegibles),
      textoConfirmar: 'Registrar el cobro',
    });
    if (!aceptado) return false;
    return enviar(async () => {
      const diferenciasMenores = elegibles.diferencias.value;
      resultado.value = await apiCobros.registrar({
        ...solicitudDeCobro(conCargosDeRetencion(edicion, elegibles.retenciones.value, elegibles.cargos.value)),
        ...(diferenciasMenores.length > 0 ? { diferenciasMenores } : {}),
      });
    });
  }

  return { registrar, resultado, errores, enviando };
}
