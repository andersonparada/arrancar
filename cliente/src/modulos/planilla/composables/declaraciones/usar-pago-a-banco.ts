import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import { usarClaveDeIntento } from '../pagos/clave-de-intento';
import { unicaOpcion } from '../pagos/opciones-de-medios';
import type { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import {
  datosDePagoABanco,
  pagoABancoCerrado,
  problemasDePagoABanco,
  type EdicionDePagoABanco,
} from './edicion-de-declaracion';

interface OpcionesDelPago<R> {
  medios: ReturnType<typeof usarMediosDePago>;
  /** Lo que se le dice a quien paga antes de confirmar: cuánto, a quién y de dónde sale. */
  resumen: (cuenta: string, edicion: EdicionDePagoABanco) => string;
  /** Lo que ya viene escrito al abrir la ventana (los recargos de la boleta). */
  inicial?: () => Partial<EdicionDePagoABanco>;
  /** Cómo se arma lo que se manda; por omisión, sin recargos si la casilla está vacía. */
  armarDatos?: typeof datosDePagoABanco;
  /** Lo que además se exige antes de confirmar. */
  problemasPropios?: (edicion: EdicionDePagoABanco) => Record<string, string>;
  enviar: (datos: ReturnType<typeof datosDePagoABanco>) => Promise<R>;
  exito: string;
  alTerminar: (resultado: R) => Promise<void> | void;
}

/** La pregunta de sí o no antes de pagar, con el nombre de la cuenta elegida. */
function confirmarElPago<R>(opciones: OpcionesDelPago<R>, edicion: EdicionDePagoABanco): Promise<boolean> {
  const cuenta = opciones.medios.opcionesDeCuentas.value.find((o) => o.valor === edicion.cuentaBancariaId)?.texto;
  return usarAvisos().confirmar({
    titulo: 'Confirmar el pago',
    mensaje: opciones.resumen(cuenta ?? 'la cuenta elegida', edicion),
    textoConfirmar: 'Pagar',
  });
}

const problemasDelPago = <R>(opciones: OpcionesDelPago<R>, edicion: EdicionDePagoABanco) => ({
  ...problemasDePagoABanco(edicion, fechaDeHoy()),
  ...opciones.problemasPropios?.(edicion),
});

/**
 * Pagar a la SAT o al IGSS desde una cuenta de Bancos: elige la cuenta (si hay una sola ya viene elegida), confirma con
 * un resumen y manda siempre la clave de idempotencia, así un reintento no paga dos veces.
 */
export function usarPagoABanco<R>(opciones: OpcionesDelPago<R>) {
  const claves = usarClaveDeIntento();
  const armarDatos = opciones.armarDatos ?? datosDePagoABanco;
  const accion = usarAccionConVentana<EdicionDePagoABanco, R>({
    cerrada: pagoABancoCerrado,
    validar: (edicion) => problemasDelPago(opciones, edicion),
    confirmar: (edicion) => confirmarElPago(opciones, edicion),
    enviar: (edicion) => opciones.enviar(armarDatos(edicion, claves.para(edicion))),
    exito: () => opciones.exito,
    alTerminar: (resultado) => {
      claves.olvidar();
      return opciones.alTerminar(resultado);
    },
  });
  const cuentaUnica = (): string => unicaOpcion(opciones.medios.opcionesDeCuentas.value);
  const abrir = (): void =>
    accion.abrir({
      ...pagoABancoCerrado(),
      ...opciones.inicial?.(),
      abierta: true,
      fecha: fechaDeHoy(),
      cuentaBancariaId: cuentaUnica(),
    });
  return { ...accion, abrir };
}
