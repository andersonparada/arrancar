import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiFacturaElectronica, type CorreccionDeFactura } from '../../servicios/factura-electronica.api';

const CONFIRMAR_FECHA_DE_HOY = {
  titulo: 'Emitir con la fecha de hoy',
  mensaje:
    'Ya pasó el plazo para la fecha de entrega. La factura se pedirá con la fecha de hoy y la venta conserva la suya.',
  textoConfirmar: 'Emitir con la fecha de hoy',
};

/** Corregir o volver a pedir la factura desde la ficha; `alCambiar` vuelve a leer la venta. */
export function usarFacturaDeLaFicha(ventaId: string, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const corrigiendo = ref(false);
  const emitiendo = ref(false);

  async function corregir(correccion: CorreccionDeFactura): Promise<void> {
    const pedida = await formulario.enviar(async () => {
      await apiFacturaElectronica.corregir(ventaId, correccion);
      avisos.exito('La factura se volvió a pedir.');
    });
    if (!pedida) return;
    corrigiendo.value = false;
    await alCambiar();
  }

  async function emitirConFechaDeHoy(): Promise<void> {
    if (!(await avisos.confirmar(CONFIRMAR_FECHA_DE_HOY))) return;
    emitiendo.value = true;
    await corregir({ conFechaDeHoy: true });
    emitiendo.value = false;
  }

  return { corrigiendo, emitiendo, corregir, emitirConFechaDeHoy, ...formulario };
}
