import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { detallesDeMoneda } from '../comunes/detalles-de-moneda';
import { formatearNumeroDeComprobante } from '../comunes/numero-de-comprobante';
import { detalleDeApertura } from '../comunes/de-apertura';
import { marcaDeReversion, motivoDeLaBaja } from '../movimientos/estado-de-reversion';
import { explicacionDeLiga, type AccesoALigas } from '../movimientos/ligas-de-movimiento';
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

/** Lo que otros módulos tienen ligado a la nota y su salida; de una ya anulada o revertida no se dice lo anulado. */
function detallesDeLigas(nota: Movimiento, acceso: AccesoALigas): DetalleDeRegistro[] {
  const baja = marcaDeReversion(nota) !== undefined;
  return nota.ligas
    .filter(({ situacion }) => !baja || situacion !== 'anulada')
    .map((liga) => ({ etiqueta: 'Aviso', valor: explicacionDeLiga(liga, acceso), largo: true }));
}

/** De dónde viene la nota si la generó o la marcó otro módulo, y lo que eso implica para corregirla. */
function detallesDeOrigen(nota: Movimiento, acceso: AccesoALigas): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  const apertura = detalleDeApertura(nota);
  if (apertura) detalles.push(apertura);
  const origen = textoDeOrigen(nota);
  if (origen) detalles.push({ etiqueta: 'Origen', valor: origen.replace('Origen: ', '') });
  const explicacion = explicacionDeOrigen(nota);
  if (explicacion) detalles.push({ etiqueta: 'Nota', valor: explicacion, largo: true });
  detalles.push(...detallesDeLigas(nota, acceso));
  const espera = moduloInactivoQueEspera(nota, acceso.moduloActivo);
  // La explicación de una liga ya dice que su módulo no está activo.
  if (espera && !nota.ligas.some(({ modulo }) => modulo === espera)) {
    detalles.push({ etiqueta: 'Aviso', valor: textoDeModuloInactivo(espera), largo: true });
  }
  return detalles;
}

/** Lo que muestra la tarjeta de la nota; el monto va aparte, destacado y con color. */
export function detallesDeNota(
  nota: Movimiento,
  acceso: AccesoALigas = { moduloActivo: () => true, puede: () => true },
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
  detalles.push(...detallesDeOrigen(nota, acceso));
  if (nota.observaciones) detalles.push({ etiqueta: 'Observaciones', valor: nota.observaciones, largo: true });
  const motivo = motivoDeLaBaja(nota);
  if (motivo) detalles.push(motivo);
  return detalles;
}
