import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AjusteDeConteo, ConteoDeDinero, SalidaDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { NOMBRES_DE_AJUSTE, NOMBRES_DE_DESTINO, TEXTOS_DE_CONTEO } from '../../textos-de-dinero-guardado';

const detalle = (etiqueta: string, valor: string | null, largo = false): DetalleDeRegistro[] =>
  valor ? [{ etiqueta, valor, largo }] : [];

export const tituloDeSalida = ({ efectivo, destino }: SalidaDeDinero): string =>
  `${formatearMonto(efectivo)} · ${NOMBRES_DE_DESTINO[destino]}`;

const comprobanteDe = ({ tipoDeComprobante, numeroDeComprobante }: SalidaDeDinero): string | null => {
  if (tipoDeComprobante === 'ninguno') return 'Sin comprobante';
  return numeroDeComprobante;
};

const boletaDe = ({ banco, cuenta, boleta }: SalidaDeDinero): string | null =>
  banco ? `${banco}, cuenta ${cuenta}, boleta ${boleta}` : null;

export function detallesDeSalida(salida: SalidaDeDinero): DetalleDeRegistro[] {
  return [
    ...detalle('Fecha', formatearFecha(salida.fecha)),
    ...detalle('Se entregó el', salida.entregadoEl ? formatearFecha(salida.entregadoEl) : null),
    ...detalle('Salida', salida.numero),
    ...detalle('Se le dio a', salida.entregadoA, true),
    ...detalle('En qué', salida.conceptoNombre),
    ...detalle('Comprobante', comprobanteDe(salida)),
    ...detalle('Boleta', boletaDe(salida), true),
    ...detalle('Motivo', salida.motivo, true),
    ...detalle('La anotó', salida.registradaPor),
    ...detalle(
      'Anulada',
      salida.fechaDeAnulacion && `${formatearFecha(salida.fechaDeAnulacion)}: ${salida.motivoDeAnulacion}`,
      true,
    ),
  ];
}

export const tituloDeConteo = ({ contadoEn }: ConteoDeDinero): string => formatearFechaHora(contadoEn);

/** «Cuadró», «Faltan Q…» o «Sobran Q…»; nulo para quien no ve las cifras. */
export function marcaDelConteo({ diferencia }: ConteoDeDinero): string | null {
  if (diferencia === undefined) return null;
  const sinSigno = diferencia.replace('-', '');
  if (!/[1-9]/.test(sinSigno)) return 'Cuadró';
  return `${diferencia.startsWith('-') ? 'Faltan' : 'Sobran'} ${formatearMonto(sinSigno)}`;
}

export function detallesDeConteo(conteo: ConteoDeDinero): DetalleDeRegistro[] {
  const { efectivoContado, efectivoEsperado, contadoPor, registradoPor } = conteo;
  return [
    ...(efectivoContado === null
      ? detalle('Contado', TEXTOS_DE_CONTEO.deOtro, true)
      : detalle('Contado', formatearMonto(efectivoContado))),
    ...detalle('Debía haber', efectivoEsperado === undefined ? null : formatearMonto(efectivoEsperado)),
    ...detalle('Contó', contadoPor ?? registradoPor),
    ...detalle('Lo anotó', contadoPor ? registradoPor : null),
  ];
}

export function textoDelAjuste(ajuste: AjusteDeConteo): string {
  const { tipo, monto, motivo, registradoPor, hechoPorUnaSolaPersona, fechaDeAnulacion } = ajuste;
  const quien = registradoPor ? `, por ${registradoPor}` : '';
  const sola = hechoPorUnaSolaPersona ? ' (la misma persona que contó)' : '';
  const anulado = fechaDeAnulacion ? ` Anulado el ${formatearFecha(fechaDeAnulacion)}.` : '';
  const sinPunto = motivo.trim().replace(/[.\s]+$/, '');
  return `${NOMBRES_DE_AJUSTE[tipo]} de ${formatearMonto(monto)}${quien}${sola}: ${sinPunto}.${anulado}`;
}

/**
 * «Explicar la diferencia» se ofrece solo en el último conteo, si no cuadró y nunca se ha ajustado; lo demás
 * (movimientos posteriores, mes cerrado, quién contó) lo decide el servidor.
 */
export function seOfreceAjustar(conteo: ConteoDeDinero, esElUltimo: boolean): boolean {
  const { diferencia, ajustes } = conteo;
  return esElUltimo && diferencia !== undefined && /[1-9]/.test(diferencia) && ajustes?.length === 0;
}

export const seAnuloSuAjuste = ({ ajustes }: ConteoDeDinero): boolean =>
  Boolean(ajustes?.length) && ajustes!.every(({ estado }) => estado === 'anulado');
