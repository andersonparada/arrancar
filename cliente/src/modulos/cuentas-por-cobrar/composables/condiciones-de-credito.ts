import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { CambioDeCondiciones, CondicionesDeCredito } from '../servicios/tipos';

/** Lo que se escribe en la ventana de condiciones; los dos campos son texto y vacío es «sin valor propio». */
export interface EdicionDeCondiciones {
  abierta: boolean;
  diasDeCredito: string;
  limiteDeCredito: string;
}

export const MAXIMO_DE_DIAS = 3650;

export const edicionDeCondicionesVacia = (): EdicionDeCondiciones => ({
  abierta: false,
  diasDeCredito: '',
  limiteDeCredito: '',
});

/** Abre la ventana con lo guardado. */
export const edicionDesdeCondiciones = (condiciones: CondicionesDeCredito): EdicionDeCondiciones => ({
  abierta: true,
  diasDeCredito: condiciones.diasDeCredito === null ? '' : String(condiciones.diasDeCredito),
  limiteDeCredito: condiciones.limiteDeCredito ?? '',
});

/** El plazo por omisión de la empresa: «Un mes», «2 meses» o «De contado» (0 meses). */
export function textoDeMeses(meses: number): string {
  if (meses === 0) return 'De contado';
  return meses === 1 ? 'Un mes' : `${meses} meses`;
}

/** El plazo como lo lee una persona: «30 días», «De contado» o el plazo por omisión de la empresa. */
export function textoDelPlazo({ diasDeCredito, mesesPorOmision }: CondicionesDeCredito): string {
  if (diasDeCredito === null) return `${textoDeMeses(mesesPorOmision)} (plazo por omisión de la empresa)`;
  if (diasDeCredito === 0) return 'De contado';
  return `${diasDeCredito} ${diasDeCredito === 1 ? 'día' : 'días'}`;
}

/** Lo que dice el campo de días cuando está vacío. */
export const marcaDeDiasVacios = (meses: number | null): string =>
  meses === null ? 'Vacío = el plazo por omisión' : `Vacío = ${textoDeMeses(meses).toLowerCase()}`;

/** El campo de días puede entregar un número: se trabaja siempre con el texto escrito. */
const texto = (valor: string | number | null | undefined): string => String(valor ?? '').trim();

/** Los errores por campo, para corregir antes de enviar; el servidor revisa de nuevo. */
export function erroresDeCondiciones({ diasDeCredito, limiteDeCredito }: EdicionDeCondiciones) {
  const errores: Record<string, string> = {};
  const dias = texto(diasDeCredito);
  if (dias && (!/^\d+$/.test(dias) || Number(dias) > MAXIMO_DE_DIAS)) {
    errores.diasDeCredito = `Los días de crédito son un número entero de 0 a ${MAXIMO_DE_DIAS}, o vacío.`;
  }
  const limite = texto(limiteDeCredito);
  if (limite && (aCentavos(limite) === null || (aCentavos(limite) ?? 0) < 0)) {
    errores.limiteDeCredito = 'Escriba el límite como un monto positivo, con hasta dos decimales, o déjelo vacío.';
  }
  return errores;
}

/** El cambio que se envía: vacío vuelve al plazo por omisión o quita el límite. */
export function cambioDeCondiciones({ diasDeCredito, limiteDeCredito }: EdicionDeCondiciones): CambioDeCondiciones {
  return {
    diasDeCredito: texto(diasDeCredito) === '' ? null : Number(texto(diasDeCredito)),
    limiteDeCredito: texto(limiteDeCredito) === '' ? null : texto(limiteDeCredito),
  };
}

/** Los datos de la ficha del cliente. */
export function detallesDeCondiciones(condiciones: CondicionesDeCredito): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Plazo de crédito', valor: textoDelPlazo(condiciones) },
    {
      etiqueta: 'Límite de crédito',
      valor: condiciones.limiteDeCredito === null ? 'Sin límite' : formatearMonto(condiciones.limiteDeCredito),
    },
  ];
}
