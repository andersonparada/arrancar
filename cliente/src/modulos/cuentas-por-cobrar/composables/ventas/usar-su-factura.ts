import { confirmarElMesCerrado } from '@/modulos/core/utilidades/confirmar-mes-cerrado';
import { computed, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { mesDeLasVentas } from '@/modulos/core/utilidades/ventas-anotadas';
import { apiSuFactura, type SuFacturaPedida } from '../../servicios/su-factura.api';
import type { Venta } from '../../servicios/ventas.api';
import { facturaVacia, type FacturaEnEdicion } from '../venta-con-factura/edicion-de-factura';
import { usarTipoDeFactura } from '../venta-con-factura/usar-tipo-de-factura';
import { comoVentaPorLigar, datosDeSuFactura, faltaDeSuFactura, type MesEscogido } from './edicion-de-su-factura';

const escogidoAlAbrir = (): MesEscogido => ({ mes: 'corresponde', motivo: '', hayQueElegir: false });

/** Lo escrito en la ventana y el mes del impuesto que se deriva de ello. */
function usarEscrito(venta: () => Venta) {
  const factura = ref<FacturaEnEdicion>(facturaVacia());
  const escogido = reactive(escogidoAlAbrir());
  const porLigar = computed(() => comoVentaPorLigar(venta(), venta().suFactura?.entregadaEl ?? venta().fecha));
  const meses = computed(() => {
    const { fechaDeEmision } = factura.value;
    return fechaDeEmision ? mesDeLasVentas([porLigar.value], [porLigar.value.ventaId], fechaDeEmision) : null;
  });
  function limpiar(): void {
    factura.value = facturaVacia();
    Object.assign(escogido, escogidoAlAbrir());
  }
  const conElMes = () => ({ meses: meses.value, escogido });
  return { factura, escogido, porLigar, meses, limpiar, conElMes };
}

/** Con servicios el sistema no propone el mes: se quita «como corresponde» y se elige. */
function pedirElMes(escogido: MesEscogido, error: unknown): void {
  if (!(error instanceof ErrorApi) || error.codigo !== 'mes_del_impuesto_por_elegir') return;
  Object.assign(escogido, { hayQueElegir: true, mes: '' });
}

/** Si el tipo no es el del régimen, se confirma antes de guardar. */
const confirmarElTipo = (aviso: string | null) =>
  !aviso ||
  usarAvisos().confirmar({ titulo: '¿Es ese el tipo de la factura?', mensaje: aviso, textoConfirmar: 'Sí, es ese' });

async function registrar(ventaId: string, datos: SuFacturaPedida, escogido: MesEscogido): Promise<void> {
  await apiSuFactura.registrar(ventaId, datos).catch((error: unknown) => {
    pedirElMes(escogido, error);
    throw error;
  });
  usarAvisos().exito(`Listo. La venta quedó con su factura ${datos.serie}-${datos.numero}.`);
}

/** La ventana «Registrar su factura» de la ficha de una venta ya anotada. */
export function usarSuFactura(venta: () => Venta, alGuardar: () => void) {
  const abierta = ref(false);
  const escrito = usarEscrito(venta);
  const tipo = usarTipoDeFactura(escrito.factura, (fecha) => apiSuFactura.tipos(venta().id, fecha));
  const { enviando, errores, enviar } = usarFormulario();
  const falta = computed(() => faltaDeSuFactura(escrito.factura.value, escrito.porLigar.value, escrito.conElMes()));

  async function guardar(): Promise<void> {
    if (falta.value || enviando.value || !(await confirmarElMesCerrado(tipo.avisoDeMesCerrado))) return;
    if (!(await confirmarElTipo(tipo.aviso))) return;
    const datos = datosDeSuFactura(escrito.factura.value, escrito.conElMes());
    await enviar(async () => {
      await registrar(venta().id, { ...datos, ...(tipo.aviso && { tipoConfirmado: true }) }, escrito.escogido);
      abierta.value = false;
      alGuardar();
    });
  }

  function abrir(): void {
    escrito.limpiar();
    tipo.reiniciar();
    errores.value = {};
    abierta.value = true;
  }
  const cerrar = () => void (enviando.value || (abierta.value = false));

  return { abierta, ...escrito, tipo, falta, enviando, errores, abrir, cerrar, guardar };
}
