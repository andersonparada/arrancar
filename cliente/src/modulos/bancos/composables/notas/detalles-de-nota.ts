import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { detallesDeMoneda } from '../comunes/detalles-de-moneda';
import { ETIQUETA_DE_TERCERO } from '../comunes/tercero-del-movimiento';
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

const aviso = (valor: string): DetalleDeRegistro => ({ etiqueta: 'Aviso', valor, largo: true });

/**
 * Lo que otros módulos tienen ligado a la nota o esperan de ella, y la salida. En una ya anulada, revertida o que es
 * la reversión de otra no queda nada que cambiar: no se dice lo anulado ni que active un módulo.
 */
function avisosDeModulos(nota: Movimiento, acceso: AccesoALigas): DetalleDeRegistro[] {
  const baja = marcaDeReversion(nota) !== undefined;
  const avisos = nota.ligas
    .filter(({ situacion }) => !baja || situacion !== 'anulada')
    .map((liga) => aviso(explicacionDeLiga(liga, nota, acceso)));
  const espera = baja ? null : moduloInactivoQueEspera(nota, acceso.moduloActivo);
  // La explicación de una liga ya dice que su módulo no está activo.
  if (espera && !nota.ligas.some(({ modulo }) => modulo === espera)) avisos.push(aviso(textoDeModuloInactivo(espera)));
  return avisos;
}

/** De dónde viene la nota si la generó o la marcó otro módulo, y lo que eso implica para corregirla. */
function detallesDeOrigen(nota: Movimiento, acceso: AccesoALigas): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  const apertura = detalleDeApertura(nota);
  if (apertura) detalles.push(apertura);
  const origen = textoDeOrigen(nota);
  if (origen) detalles.push({ etiqueta: 'Origen', valor: origen.replace('Origen: ', '') });
  const avisos = avisosDeModulos(nota, acceso);
  // La liga de su origen o el aviso de módulo apagado ya dicen quién lo generó y qué hacer.
  const yaExplicado =
    nota.ligas.some(({ clase }) => clase === 'origen') || moduloInactivoQueEspera(nota, acceso.moduloActivo) !== null;
  const explicacion = yaExplicado ? null : explicacionDeOrigen(nota);
  if (explicacion) detalles.push({ etiqueta: 'Nota', valor: explicacion, largo: true });
  detalles.push(...avisos);
  return detalles;
}

const detallesDeQuien = ({ beneficiario, terceroNombre }: Movimiento): DetalleDeRegistro[] => [
  { etiqueta: 'Beneficiario u origen', valor: formatearTexto(beneficiario) },
  ...(terceroNombre ? [{ etiqueta: ETIQUETA_DE_TERCERO, valor: terceroNombre }] : []),
];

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
    ...detallesDeQuien(nota),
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
