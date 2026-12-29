import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiVentasSinFactura, type VentaSinFactura } from '../../servicios/ventas-sin-factura.api';
import { mesAnterior, resumenDelAjuste } from './resumen-del-ajuste';

function confirmacionDe(mes: string, { cuantas, total, iva }: ReturnType<typeof resumenDelAjuste>) {
  return {
    titulo: 'Confirmar el ajuste',
    mensaje: `Se anotará el IVA de ${cuantas} venta(s) sin factura de ${formatearMes(mes)}, por ${formatearMonto(total)} (IVA ${formatearMonto(iva)}). Se puede seguir pidiendo su factura después.`,
    textoConfirmar: 'Confirmar el ajuste',
  };
}

function usarConfirmacion(mes: Ref<string>, ventas: Ref<VentaSinFactura[]>, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();
  const resumen = computed(() => resumenDelAjuste(ventas.value));

  async function confirmar(): Promise<void> {
    if (!(await avisos.confirmar(confirmacionDe(mes.value, resumen.value)))) return;
    const hecho = await enviar(async () => {
      const { ajustadas } = await apiVentasSinFactura.confirmar(mes.value);
      avisos.exito(`Ajuste confirmado: ${ajustadas} venta(s).`);
    });
    if (hecho) await cargar();
  }

  return { resumen, confirmando: enviando, confirmar };
}

/** Las ventas entregadas en un mes que siguen sin factura y su confirmación. */
export function usarVentasSinFactura() {
  const mes = ref(mesAnterior(new Date()));
  const carga = usarCarga(
    () => apiVentasSinFactura.listar(mes.value),
    [] as VentaSinFactura[],
    'No se pudieron leer las ventas sin factura.',
  );
  const { datos: ventas, cargando, fallo, cargar } = carga;
  watch(mes, (nuevo) => nuevo && void cargar());
  return { mes, ventas, cargando, fallo, cargar, ...usarConfirmacion(mes, ventas, cargar) };
}
