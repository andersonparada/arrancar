import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type Abono, type AbonoConAdvertencias } from '../../servicios/descuentos.api';
import { unicaOpcion, sinDisponibles } from '../pagos/opciones-de-medios';
import type { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import {
  datosDelPagoDeReintegro,
  erroresDelPagoDeReintegro,
  resumenDelPagoDeReintegro,
  sinPagoDeReintegro,
  type EdicionDePagoDeReintegro,
} from './pago-de-reintegro';
import { exitoDelReintegro } from './textos-del-pago-de-reintegro';
import type { EdicionDeReintegro } from './reintegro-de-descuento';

type Medios = ReturnType<typeof usarMediosDePago>;

const medioElegido = (medios: Medios, pago: EdicionDePagoDeReintegro): string => {
  const [opciones, elegido] =
    pago.forma === 'transferencia'
      ? [medios.opcionesDeCuentas.value, pago.cuentaBancariaId]
      : [medios.opcionesDeChequeras.value, pago.chequeraId];
  return sinDisponibles(opciones.find((opcion) => opcion.valor === elegido)?.texto ?? '');
};

const pagoDe = (medios: Medios, reintegro: Abono): EdicionDePagoDeReintegro => ({
  ...sinPagoDeReintegro(),
  id: reintegro.id,
  monto: reintegro.monto,
  cuentaBancariaId: unicaOpcion(medios.opcionesDeCuentas.value) || null,
  chequeraId: unicaOpcion(medios.opcionesDeChequeras.value) || null,
});

interface Contexto {
  ventana: Ref<EdicionDeReintegro>;
  medios: Medios;
  alTerminar: (exito: string) => Promise<void>;
}

/** Revisar, confirmar y enviar el pago que está abierto. */
function usarEnvio({ ventana, medios, alTerminar }: Contexto, pago: Ref<EdicionDePagoDeReintegro>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();

  const confirmado = (): Promise<boolean> => {
    const datos = { persona: ventana.value.persona, medio: medioElegido(medios, pago.value) };
    const mensaje = resumenDelPagoDeReintegro(pago.value, datos);
    return avisos.confirmar({ titulo: 'Confirmar el pago del reintegro', mensaje, textoConfirmar: 'Pagar reintegro' });
  };

  async function guardar(): Promise<void> {
    const descuentoId = ventana.value.descuento?.id;
    const id = pago.value.id;
    formulario.errores.value = erroresDelPagoDeReintegro(pago.value);
    if (!descuentoId || !id || Object.keys(formulario.errores.value).length || !(await confirmado())) return;
    let respuesta: AbonoConAdvertencias | undefined;
    const datos = datosDelPagoDeReintegro(pago.value);
    const llamada = async () => (respuesta = await apiDescuentos.pagarReintegro(descuentoId, id, datos));
    if (!(await formulario.enviar(llamada))) return;
    mostrarAdvertencias(avisos, respuesta?.advertencias);
    pago.value = sinPagoDeReintegro();
    await alTerminar(exitoDelReintegro(respuesta!));
  }
  return { formulario, guardar };
}

/** Pagar por Bancos un reintegro que quedó «por pagar». */
export function usarPagoDeReintegro(contexto: Contexto) {
  const pago = ref<EdicionDePagoDeReintegro>(sinPagoDeReintegro());
  const { formulario, guardar } = usarEnvio(contexto, pago);
  const empezar = (reintegro: Abono): void => {
    formulario.errores.value = {};
    pago.value = pagoDe(contexto.medios, reintegro);
  };
  const cancelar = (): void => void (pago.value = sinPagoDeReintegro());
  return { pago, errores: formulario.errores, enviando: formulario.enviando, empezar, cancelar, guardar };
}
