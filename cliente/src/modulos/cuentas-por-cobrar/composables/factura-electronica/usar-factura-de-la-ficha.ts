import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiFacturaElectronica,
  type CorreccionDeFactura,
  type FacturaElectronica,
} from '../../servicios/factura-electronica.api';
import { AVISO_DE_OTRO_MES } from './correccion-de-factura';

const CONFIRMAR_FECHA_DE_HOY = {
  titulo: 'Emitir con la fecha de hoy',
  mensaje: `Ya pasó el plazo para la fecha de entrega. La factura se pedirá con la fecha de hoy y la venta conserva la suya. ${AVISO_DE_OTRO_MES}`,
  textoConfirmar: 'Emitir con la fecha de hoy',
};

/** Vuelve a pedir la factura y repite lo que el servidor avisa de la nueva. */
async function pedirDeNuevo(ventaId: string, correccion: CorreccionDeFactura): Promise<void> {
  const avisos = usarAvisos();
  const venta = await apiFacturaElectronica.corregir(ventaId, correccion);
  avisos.exito('La factura se volvió a pedir.');
  venta.avisos?.forEach((aviso) => avisos.info(aviso));
}

const CONFIRMAR_SUSTITUTA = {
  titulo: 'Emitir la factura que la sustituye',
  mensaje:
    'Se pedirá otra factura de esta venta, con los mismos datos. La venta, el cobro y la entrega quedan como están: solo cambian la serie, el número y la autorización.',
  textoConfirmar: 'Emitir la sustituta',
};

/** Pide la factura que reemplaza a la que la SAT rechazó, después de decir qué cambia y qué no. */
function usarSustitucion(ventaId: string, emitiendo: Ref<boolean>, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  return async function sustituir(): Promise<void> {
    if (!(await avisos.confirmar(CONFIRMAR_SUSTITUTA))) return;
    emitiendo.value = true;
    try {
      await apiFacturaElectronica.sustituir(ventaId);
      avisos.exito('La factura sustituta se pidió al certificador.');
      await alCambiar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo pedir la factura.');
    } finally {
      emitiendo.value = false;
    }
  };
}

/** Corregir o volver a pedir la factura desde la ficha; `alCambiar` vuelve a leer la venta. */
export function usarFacturaDeLaFicha(ventaId: string, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const corrigiendo = ref(false);
  const emitiendo = ref(false);

  async function corregir(correccion: CorreccionDeFactura): Promise<void> {
    const pedida = await formulario.enviar(() => pedirDeNuevo(ventaId, correccion));
    if (!pedida) return;
    corrigiendo.value = false;
    await alCambiar();
  }

  /** La rechazada se pide con los datos a la vista: sin corregirlos, la volverían a rechazar. */
  async function emitirConFechaDeHoy({ acciones }: FacturaElectronica): Promise<void> {
    if (acciones.corregir) {
      corrigiendo.value = true;
      return;
    }
    if (!(await avisos.confirmar(CONFIRMAR_FECHA_DE_HOY))) return;
    emitiendo.value = true;
    await corregir({ conFechaDeHoy: true });
    emitiendo.value = false;
  }

  const sustituir = usarSustitucion(ventaId, emitiendo, alCambiar);

  return { corrigiendo, emitiendo, corregir, emitirConFechaDeHoy, sustituir, ...formulario };
}
