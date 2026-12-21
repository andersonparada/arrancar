import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosDeLiquidacion, DestinoDelFaltante } from '../../servicios/pagos.tipos';
import { NOMBRES_DE_DESTINO_DEL_FALTANTE } from './textos-de-pagos';

/** Lo que se escribe al liquidar un retiro: lo que el custodio devuelve; el faltante sale de la resta. */
export interface EdicionDeLiquidacion {
  abierta: boolean;
  devuelto: string;
  cuentaBancariaId: string;
  referencia: string;
  motivoDeFaltante: string;
  destino: DestinoDelFaltante | '';
  /** A quien se le cobra el faltante: sin él no se puede escoger «se le cobra al custodio». */
  custodioTerceroId: string;
}

export const liquidacionCerrada = (): EdicionDeLiquidacion => ({
  abierta: false,
  devuelto: '',
  cuentaBancariaId: '',
  referencia: '',
  motivoDeFaltante: '',
  destino: '',
  custodioTerceroId: '',
});

/** Al abrir, se supone que el custodio devuelve todo lo que sobró; si falta algo, lo corrige. */
export const liquidacionInicial = (disponible: string, custodioTerceroId = ''): EdicionDeLiquidacion => ({
  ...liquidacionCerrada(),
  abierta: true,
  devuelto: disponible,
  custodioTerceroId,
});

const COBRA: DestinoDelFaltante = 'cuenta_por_cobrar_al_custodio';

/** El faltante se le cobra al custodio (una cuenta por cobrar a su tercero). */
export const cobraAlCustodio = (edicion: EdicionDeLiquidacion): boolean => edicion.destino === COBRA;

/** El tercero que se propone: el que se llama igual que el custodio (si es un trabajador, su persona de Terceros). */
export function terceroDelCustodio(terceros: readonly { valor: string; texto: string }[], custodio: string): string {
  const igual = (texto: string) => texto.trim().toLowerCase() === custodio.trim().toLowerCase();
  const coincidencias = terceros.filter(({ texto }) => igual(texto));
  return coincidencias.length === 1 ? coincidencias[0]!.valor : '';
}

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
  if (cobraAlCustodio(edicion) && !edicion.custodioTerceroId)
    problemas.custodioTerceroId = 'Elija a quién se le cobra el faltante.';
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

/** Lo que solo se manda si falta dinero: el motivo, el destino y, si se cobra, a quién. */
function datosDelFaltante(edicion: EdicionDeLiquidacion): Partial<DatosDeLiquidacion> {
  return {
    motivoDeFaltante: edicion.motivoDeFaltante.trim(),
    destinoDelFaltante: edicion.destino as DestinoDelFaltante,
    ...(cobraAlCustodio(edicion) ? { custodioTerceroId: edicion.custodioTerceroId } : {}),
  };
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
    ...(faltante > 0 ? datosDelFaltante(edicion) : {}),
  };
}

/** Lo que se le cuenta al operador antes de cerrar el retiro. */
export function resumenDeLiquidacion(edicion: EdicionDeLiquidacion, disponible: string): string {
  const faltante = faltanteDe(edicion, disponible) ?? 0;
  const devuelto = formatearMonto(centavosATexto(aCentavos(edicion.devuelto) ?? 0));
  if (faltante === 0) return `Se cierra el retiro: se depositan ${devuelto} y no falta nada.`;
  return `Se cierra el retiro con un faltante de ${formatearMonto(centavosATexto(faltante))} (se depositan ${devuelto}). El faltante queda registrado y no se puede deshacer.`;
}

/**
 * Los destinos del faltante. «Se le cobra al custodio» se ve siempre, pero no se puede escoger si la empresa no lo permite
 * o mientras no se haya elegido el tercero a quien se le cobra: la opción dice por qué.
 */
export function opcionesDeDestino(
  edicion: Pick<EdicionDeLiquidacion, 'custodioTerceroId'>,
  cobroPermitido: boolean,
): { valor: DestinoDelFaltante; texto: string; deshabilitada: boolean }[] {
  const sinTercero = cobroPermitido && !edicion.custodioTerceroId;
  const cobra = !cobroPermitido
    ? 'Se le cobra al custodio (la empresa no lo permite)'
    : sinTercero
      ? 'Se le cobra al custodio (primero elija a quién)'
      : NOMBRES_DE_DESTINO_DEL_FALTANTE[COBRA];
  return [
    { valor: COBRA, texto: cobra, deshabilitada: !cobroPermitido || sinTercero },
    { valor: 'perdida', texto: NOMBRES_DE_DESTINO_DEL_FALTANTE.perdida, deshabilitada: false },
  ];
}
