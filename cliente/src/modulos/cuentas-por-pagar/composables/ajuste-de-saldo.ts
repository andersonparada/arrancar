import { contadorDeCaracteres } from '@/modulos/core/utilidades/contador-de-caracteres';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CausaDeAjuste, DatosDeAjuste, FichaDelDocumento } from '../servicios/tipos';
import { CAUSAS_DE_AJUSTE } from '../textos';
import { centavosDe } from './dinero';
import { mensajeDeFechaMinima, origenDeLaFechaDeLaNota } from './origen-de-la-fecha-minima';
import { errorDelMotivo } from './reglas-de-acciones';

export const MAXIMO_DE_LA_REFERENCIA_DEL_AJUSTE = 100;

/** Lo que se escribe en la ventana de ajustar; la causa vacía es «todavía no escogió». */
export interface EdicionDeAjuste {
  abierta: boolean;
  monto: string;
  fecha: string;
  causa: CausaDeAjuste | '';
  referencia: string;
  motivo: string;
  /** Acepta el tipo de cambio anterior si falta la publicación del día (solo en moneda extranjera). */
  confirmarTipoAnterior: boolean;
}

export const edicionDeAjusteVacia = (): EdicionDeAjuste => ({
  abierta: false,
  monto: '',
  fecha: '',
  causa: '',
  referencia: '',
  motivo: '',
  confirmarTipoAnterior: false,
});

/** Al abrir: se propone todo el saldo libre y la fecha de hoy. */
export const edicionDeAjuste = (saldoLibre: string, hoy: string): EdicionDeAjuste => ({
  ...edicionDeAjusteVacia(),
  abierta: true,
  monto: saldoLibre,
  fecha: hoy,
});

/** «Diferencia menor» está apagada para la empresa cuando su tope es cero. */
export const causaDeDiferenciaMenorApagada = (tope: string): boolean => (centavosDe(tope) ?? 0) <= 0;

/** Las causas por nombre, con la invitación a escoger primero; sin «Diferencia menor» si la empresa la apagó. */
export function opcionesDeCausaDeAjuste(tope: string): { valor: CausaDeAjuste | ''; texto: string }[] {
  const apagada = causaDeDiferenciaMenorApagada(tope);
  const causas = (Object.entries(CAUSAS_DE_AJUSTE) as [CausaDeAjuste, string][])
    .filter(([valor]) => !(apagada && valor === 'diferencia_menor'))
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' }));
  return [{ valor: '', texto: 'Escoja la causa' }, ...causas];
}

/** La fecha cae en un año anterior al de hoy: puede afectar estados financieros ya cerrados (solo avisa). */
export const esDeAnioAnterior = (fecha: string, hoy: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(fecha) && Number(fecha.slice(0, 4)) < Number(hoy.slice(0, 4));

/** «Diferencia menor» no se ofrece con tope cero; el tope viene de la ficha. */
export const topeDeDiferenciaMenor = (ficha: Pick<FichaDelDocumento, 'topeDiferenciaMenor'>): number =>
  centavosDe(ficha.topeDiferenciaMenor) ?? 0;

/** El tope de «Diferencia menor» y la moneda en que está (la de la nota). */
export interface TopeDeAjuste {
  valor: string;
  moneda?: string;
}

/** La ayuda de la causa escogida; en «Diferencia menor» dice el tope de la empresa (en otra moneda, que se compara en quetzales). */
export function ayudaDeLaCausa(
  causa: CausaDeAjuste | '',
  tope: TopeDeAjuste,
  ayudas: Record<CausaDeAjuste, string>,
): string {
  if (!causa) return '';
  if (causa !== 'diferencia_menor') return ayudas[causa];
  const enOtraMoneda = tope.moneda && tope.moneda !== 'GTQ';
  const nota = enOtraMoneda
    ? ' El tope de la empresa es en quetzales: se compara el equivalente al tipo de la fecha.'
    : '';
  return `${ayudas[causa]} Hasta ${formatearMonto(tope.valor, tope.moneda)}.${nota}`;
}

function errorDelMonto(monto: string, saldoLibre: string, moneda: string): string | null {
  const centavos = centavosDe(monto);
  if (centavos === null || centavos <= 0) return 'Escriba un monto mayor que cero, con hasta dos decimales.';
  return centavos > (centavosDe(saldoLibre) ?? 0)
    ? `Solo hay ${formatearMonto(saldoLibre, moneda)} a favor en la nota; baje el monto.`
    : null;
}

function errorDeLaFecha(fecha: string, ficha: FichaDelDocumento, hoy: string): string | null {
  if (!fecha) return 'Escriba la fecha del ajuste.';
  if (fecha > hoy) return 'La fecha no puede ser futura.';
  const minima = ficha.fechaMinimaDeAjuste;
  return minima && fecha < minima
    ? mensajeDeFechaMinima(minima, origenDeLaFechaDeLaNota(ficha.origen === 'saldo_inicial'))
    : null;
}

function errorDeLaDiferenciaMenor(monto: string, tope: string, moneda: string): string | null {
  if (causaDeDiferenciaMenorApagada(tope))
    return 'La causa «Diferencia menor» está desactivada para esta empresa. Use «No se recuperará» si el saldo no se va a cobrar.';
  if (moneda !== 'GTQ') return null;
  return (centavosDe(monto) ?? 0) > (centavosDe(tope) ?? 0)
    ? `Como «Diferencia menor» solo se puede ajustar hasta ${formatearMonto(tope, moneda)}. Use «No se recuperará» si no se va a cobrar.`
    : null;
}

function errorDeLaCausa({ causa, monto, referencia }: EdicionDeAjuste, tope: TopeDeAjuste): string | null {
  if (causa === 'diferencia_menor') return errorDeLaDiferenciaMenor(monto, tope.valor, tope.moneda ?? 'GTQ');
  if (causa === 'compensado_con_otra_cuenta' && !referencia.trim())
    return 'Escriba con qué se compensó (factura de venta, recibo o acuerdo).';
  return null;
}

/** Errores por campo antes de molestar al servidor; vacío si todo está bien. */
export function erroresDeAjuste(
  edicion: EdicionDeAjuste,
  ficha: FichaDelDocumento,
  hoy: string,
): Record<string, string> {
  const posibles: Record<string, string | null> = {
    monto: errorDelMonto(edicion.monto, ficha.saldo, ficha.moneda),
    fecha: errorDeLaFecha(edicion.fecha, ficha, hoy),
    causa: edicion.causa ? null : 'Escoja por qué se da de baja el saldo.',
    motivo: errorDelMotivo(edicion.motivo),
    referencia: contadorDeCaracteres(edicion.referencia, MAXIMO_DE_LA_REFERENCIA_DEL_AJUSTE).error,
  };
  const errorDeCausa = edicion.causa
    ? errorDeLaCausa(edicion, { valor: ficha.topeDiferenciaMenor, moneda: ficha.moneda })
    : null;
  if (errorDeCausa) posibles[edicion.causa === 'diferencia_menor' ? 'monto' : 'referencia'] ??= errorDeCausa;
  return Object.fromEntries(Object.entries(posibles).filter((par): par is [string, string] => par[1] !== null));
}

/** El cuerpo de la solicitud; solo se llama con la edición ya validada. */
export const datosDeAjuste = (edicion: EdicionDeAjuste): DatosDeAjuste => ({
  monto: String(edicion.monto).trim(),
  fecha: edicion.fecha,
  causa: edicion.causa as CausaDeAjuste,
  motivo: edicion.motivo.trim(),
  referencia: edicion.referencia.trim() || null,
  ...(edicion.confirmarTipoAnterior ? { confirmarTipoAnterior: true } : {}),
});

/** Lo que va a pasar al confirmar. */
export function resumenDeAjuste(edicion: EdicionDeAjuste, ficha: FichaDelDocumento): string {
  const monto = formatearMonto(edicion.monto, ficha.moneda);
  const queda = (centavosDe(ficha.saldo) ?? 0) - (centavosDe(edicion.monto) ?? 0);
  const resto =
    queda > 0
      ? `Quedarán ${formatearMonto((queda / 100).toFixed(2), ficha.moneda)} a favor.`
      : 'La nota quedará sin saldo a favor.';
  return `Se darán de baja ${monto} del saldo a favor de la nota. ${resto}`;
}
