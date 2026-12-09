import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { detallesDeMoneda } from '../comunes/detalles-de-moneda';
import { formatearNumeroDeComprobante } from '../comunes/numero-de-comprobante';
import { detalleDeApertura } from '../comunes/de-apertura';
import { motivoDeLaBaja } from '../movimientos/estado-de-reversion';
import { textoDeOrigen } from '../movimientos/origen-y-causa';
import { CLASE_DE_TIPO, SIGNO_DE_TIPO } from '../movimientos/estilo-de-tipo';
import {
  detallesDeDesglose,
  explicacionDeOrigen,
  moduloInactivoQueEspera,
  textoDeModuloInactivo,
} from './marca-de-nota';
import { OPCIONES_DE_TIPO } from './edicion-de-nota';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Movimiento } from '../../servicios/movimientos.api';

export { CLASE_DE_TIPO, SIGNO_DE_TIPO };

export const tituloDeNota = (nota: Pick<Movimiento, 'tipo'>): string =>
  OPCIONES_DE_TIPO[nota.tipo as 'credito' | 'debito'];

/** De dónde viene la nota si la generó o la marcó otro módulo, y lo que eso implica para corregirla. */
function detallesDeOrigen(nota: Movimiento, moduloActivo: (modulo: string) => boolean): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  const apertura = detalleDeApertura(nota);
  if (apertura) detalles.push(apertura);
  const origen = textoDeOrigen(nota);
  if (origen) detalles.push({ etiqueta: 'Origen', valor: origen.replace('Origen: ', '') });
  const explicacion = explicacionDeOrigen(nota);
  if (explicacion) detalles.push({ etiqueta: 'Nota', valor: explicacion, largo: true });
  const espera = moduloInactivoQueEspera(nota, moduloActivo);
  if (espera) detalles.push({ etiqueta: 'Aviso', valor: textoDeModuloInactivo(espera), largo: true });
  return detalles;
}

/** Lo que muestra la tarjeta de la nota; el monto va aparte, destacado y con color. */
export function detallesDeNota(
  nota: Movimiento,
  moduloActivo: (modulo: string) => boolean = () => true,
): DetalleDeRegistro[] {
  const numero = formatearNumeroDeComprobante(nota);
  const detalles: DetalleDeRegistro[] = [
    ...(numero ? [{ etiqueta: 'No.', valor: numero }] : []),
    { etiqueta: 'Cuenta', valor: formatearTexto(nota.cuentaBancariaNombre) },
    { etiqueta: 'Fecha', valor: formatearFecha(nota.fecha) },
    { etiqueta: 'Concepto', valor: formatearTexto(nota.conceptoNombre) },
    ...detallesDeMoneda(nota),
    { etiqueta: 'Referencia', valor: formatearTexto(nota.referencia) },
    { etiqueta: 'Beneficiario u origen', valor: formatearTexto(nota.beneficiario) },
  ];
  detalles.push(...detallesDeDesglose(nota));
  if (nota.interesBruto !== null) {
    detalles.push({ etiqueta: 'Interés bruto', valor: formatearMonto(nota.interesBruto, nota.moneda) });
    detalles.push({ etiqueta: 'ISR retenido', valor: formatearMonto(nota.isrRetenido, nota.moneda) });
  }
  detalles.push(...detallesDeOrigen(nota, moduloActivo));
  if (nota.observaciones) detalles.push({ etiqueta: 'Observaciones', valor: nota.observaciones, largo: true });
  const motivo = motivoDeLaBaja(nota);
  if (motivo) detalles.push(motivo);
  return detalles;
}
