import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeLiquidacion, DestinoDelFaltante } from '../../servicios/pagos.tipos';

/** Lo que se escribe al liquidar un retiro: lo que el custodio devuelve; el faltante sale de la resta. */
export interface EdicionDeLiquidacion {
  abierta: boolean;
  devuelto: string;
  cuentaBancariaId: string;
  referencia: string;
  motivoDeFaltante: string;
  destino: DestinoDelFaltante | '';
}

export const liquidacionCerrada = (): EdicionDeLiquidacion => ({
  abierta: false,
  devuelto: '',
  cuentaBancariaId: '',
  referencia: '',
  motivoDeFaltante: '',
  destino: '',
});

/** Al abrir, se supone que el custodio devuelve todo lo que sobró; si falta algo, lo corrige. */
export const liquidacionInicial = (disponible: string): EdicionDeLiquidacion => ({
  ...liquidacionCerrada(),
  abierta: true,
  devuelto: disponible,
});

/** Lo que falta (sobró menos lo devuelto), en centavos; `null` si lo devuelto no es un monto válido o pasa de lo que sobró. */
export function faltanteDe(edicion: EdicionDeLiquidacion, disponible: string): number | null {
  const devuelto = aCentavos(edicion.devuelto);
  const sobro = aCentavos(disponible);
  if (devuelto === null || sobro === null || devuelto < 0 || devuelto > sobro) return null;
  return sobro - devuelto;
}

const motivoValido = (motivo: string): boolean => motivo.trim().length >= 10 && motivo.trim().length <= 300;

/** Lo que falta si hay faltante: el motivo y a dónde va. */
function problemasDelFaltante(edicion: EdicionDeLiquidacion): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!motivoValido(edicion.motivoDeFaltante))
    problemas.motivoDeFaltante = 'Explique por qué falta dinero (de 10 a 300 letras).';
  if (!edicion.destino) problemas.destinoDelFaltante = 'Escoja a dónde va el faltante.';
  return problemas;
}

/** Lo que falta o está mal antes de enviar, por campo. */
export function problemasDeLiquidacion(edicion: EdicionDeLiquidacion, disponible: string): Record<string, string> {
  const faltante = faltanteDe(edicion, disponible);
  if (faltante === null) {
    return { devuelto: `Escriba lo que devolvió, entre 0 y ${formatearMonto(disponible)} (lo que sobró del retiro).` };
  }
  const problemas: Record<string, string> = faltante > 0 ? problemasDelFaltante(edicion) : {};
  if ((aCentavos(edicion.devuelto) ?? 0) > 0 && !edicion.cuentaBancariaId) {
    problemas.cuentaBancariaId = 'Elija la cuenta donde se deposita lo que devolvió.';
  }
  return problemas;
}

/** La solicitud: el servidor vuelve a revisar que lo devuelto más el faltante sea lo que sobró. */
export function datosDeLiquidacion(edicion: EdicionDeLiquidacion, disponible: string): DatosDeLiquidacion {
  const faltante = faltanteDe(edicion, disponible) ?? 0;
  const referencia = edicion.referencia.trim();
  return {
    devuelto: centavosATexto(aCentavos(edicion.devuelto) ?? 0),
    faltante: centavosATexto(faltante),
    ...((aCentavos(edicion.devuelto) ?? 0) > 0 ? { cuentaBancariaId: edicion.cuentaBancariaId } : {}),
    ...(referencia ? { referencia } : {}),
    ...(faltante > 0
      ? { motivoDeFaltante: edicion.motivoDeFaltante.trim(), destinoDelFaltante: edicion.destino as DestinoDelFaltante }
      : {}),
  };
}

/** Lo que se le cuenta al operador antes de cerrar el retiro. */
export function resumenDeLiquidacion(edicion: EdicionDeLiquidacion, disponible: string): string {
  const faltante = faltanteDe(edicion, disponible) ?? 0;
  const devuelto = formatearMonto(centavosATexto(aCentavos(edicion.devuelto) ?? 0));
  if (faltante === 0) return `Se cierra el retiro: se depositan ${devuelto} y no falta nada.`;
  return `Se cierra el retiro con un faltante de ${formatearMonto(centavosATexto(faltante))} (se depositan ${devuelto}). El faltante queda registrado y no se puede deshacer.`;
}
