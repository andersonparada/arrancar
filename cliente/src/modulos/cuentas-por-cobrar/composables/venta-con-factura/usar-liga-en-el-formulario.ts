import { confirmarElMesCerrado } from '@/modulos/core/utilidades/confirmar-mes-cerrado';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { Venta } from '../../servicios/ventas.api';
import type { VentaLigadaSinAcceso } from '../../servicios/tipos-de-venta-con-factura';
import type { DatosDelCobro } from '../cobro-en-curso';
import type { usarCobro } from '../usar-cobro';
import type { usarClienteDeLaVenta } from '../ventas/usar-cliente-de-la-venta';
import type { Salidas } from './despues-de-registrar';
import type { usarDatosDeFactura } from './usar-datos-de-factura';
import { usarLigaDeLaVenta, type EnlaceDeLiga } from './usar-liga-de-la-venta';
import type { usarPagoDeFactura } from './usar-pago-de-factura';

type Formulario = Pick<ReturnType<typeof usarDatosDeFactura>, 'factura' | 'puesto' | 'tipo'> & {
  cliente: ReturnType<typeof usarClienteDeLaVenta>;
  pago: ReturnType<typeof usarPagoDeFactura>;
  limpiar: () => void;
};

interface Envio {
  cobro: ReturnType<typeof usarCobro>;
  enlace: EnlaceDeLiga;
  salidas: Salidas;
}

/** Lo mismo que se mandó, otra vez: la venta de siempre, ahora con «es otra venta». */
const datosDelCobro = ({ factura, cliente, pago }: Formulario): DatosDelCobro => ({
  ...{ pagos: pago.pedidos(), motivo: null, motivoTexto: '' },
  clienteId: cliente.cliente.value?.id ?? null,
  condicion: factura.value.condicion,
});

/** Ligada: se va a la ficha de la venta o, si no se puede abrir, se dice aquí y queda listo para la siguiente. */
function despuesDeLigar(formulario: Formulario, { salidas }: Envio, registrada: Venta | VentaLigadaSinAcceso) {
  const { tipoDte, serie, numero } = formulario.factura.value;
  const documento = `${tipoDte} ${serie.trim()}-${numero.trim()}`;
  const avisos = registrada.avisos ?? [];
  formulario.limpiar();
  if (!('sinAcceso' in registrada) && salidas.puedeVerLaVenta()) {
    return salidas.abrirLaFicha(registrada.id, avisos, false);
  }
  const titulo = `La venta n.º ${registrada.numero} quedó ligada`;
  return salidas.seguirAqui({ documento, avisos, titulo });
}

/** Desde el aviso nadie pasó por «Registrar»: el tipo que no es del régimen se confirma aquí. */
async function confirmarElTipo({ tipo, factura }: Formulario): Promise<boolean> {
  if (!tipo.aviso) return true;
  return usarAvisos().confirmar({
    titulo: 'El tipo de factura no es el de su régimen',
    mensaje: tipo.aviso,
    textoConfirmar: `La factura dice ${factura.value.tipoDte}: registrarla así`,
    textoCancelar: 'Corregir el tipo',
  });
}

export function usarLigaEnElFormulario(formulario: Formulario, envio: Envio) {
  return usarLigaDeLaVenta({
    factura: () => formulario.factura.value,
    clienteId: () => formulario.cliente.cliente.value?.id ?? null,
    donde: () => ({ cajaId: formulario.puesto.cajaId.value ?? '', tipoConfirmado: !!formulario.tipo.aviso }),
    enlace: envio.enlace,
    confirmarElTipo: async () =>
      (await confirmarElMesCerrado(formulario.tipo.avisoDeMesCerrado)) && confirmarElTipo(formulario),
    repetir: () => envio.cobro.cobrar(datosDelCobro(formulario)),
    alLigar: (registrada) => despuesDeLigar(formulario, envio, registrada),
  });
}
