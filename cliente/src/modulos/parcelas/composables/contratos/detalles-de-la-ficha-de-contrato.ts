import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearOpcion, formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Contrato } from '../../servicios/contratos.api';
import { textoDeRenta, textoDeVigencia } from './detalles-de-contrato';
import {
  OPCIONES_DE_CLASE,
  OPCIONES_DE_DOCUMENTO,
  OPCIONES_DE_ESTADO,
  OPCIONES_DE_IUSI,
  OPCIONES_DE_LADO,
} from './opciones-de-contrato';

/** La inscripción en el registro en una frase: si está inscrito, cuándo y con qué datos. */
export function textoDeInscripcion(contrato: Contrato): string {
  if (!contrato.inscrito) return 'No está inscrito';
  const partes = [
    'Inscrito',
    contrato.fechaDeInscripcion ? formatearFecha(contrato.fechaDeInscripcion) : null,
    contrato.datosDeInscripcion,
  ];
  return partes.filter(Boolean).join(' · ');
}

/** Los datos de la ficha que siempre se ven: quién, dónde, cuándo y por cuánto. */
function datosPrincipales(contrato: Contrato): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Estado', valor: OPCIONES_DE_ESTADO[contrato.estado] },
    { etiqueta: 'Clase', valor: formatearOpcion(OPCIONES_DE_CLASE, contrato.clase) },
    { etiqueta: 'Lado', valor: formatearOpcion(OPCIONES_DE_LADO, contrato.lado) },
    { etiqueta: 'Localidad', valor: contrato.localidadNombre },
    { etiqueta: 'Contraparte', valor: contrato.contraparte },
    { etiqueta: 'Vigencia', valor: textoDeVigencia(contrato) },
    { etiqueta: 'Prórroga automática', valor: formatearSiNo(contrato.prorrogaAutomatica) },
  ];
}

/** El producto y la unidad de Inventarios de una renta que se paga con cosecha, si el contrato los tiene. */
function datosDeInventarios({ articuloNombre, unidadDeEspecieNombre }: Contrato): DetalleDeRegistro[] {
  const datos: DetalleDeRegistro[] = [];
  if (articuloNombre) datos.push({ etiqueta: 'Producto de Inventarios', valor: articuloNombre });
  if (unidadDeEspecieNombre) datos.push({ etiqueta: 'Unidad de Inventarios', valor: unidadDeEspecieNombre });
  return datos;
}

/** La renta y quién paga el IUSI. */
function datosDeLaRenta(contrato: Contrato, conInventarios: boolean): DetalleDeRegistro[] {
  const renta: DetalleDeRegistro[] = [{ etiqueta: 'Renta', valor: textoDeRenta(contrato), largo: true }];
  if (conInventarios) renta.push(...datosDeInventarios(contrato));
  if (contrato.formaDeRenta) {
    renta.push(
      { etiqueta: 'Día de vencimiento', valor: formatearTexto(contrato.diaDeVencimiento) },
      { etiqueta: 'Meses pagados por anticipado', valor: String(contrato.mesesDeRentaAnticipada) },
    );
  }
  return [...renta, { etiqueta: 'IUSI a cargo de', valor: formatearOpcion(OPCIONES_DE_IUSI, contrato.iusiACargoDe) }];
}

/** El papel, la inscripción y, si ya no rige, cómo terminó. */
function datosDelPapelYElCierre(contrato: Contrato): DetalleDeRegistro[] {
  const datos: DetalleDeRegistro[] = [
    { etiqueta: 'Documento', valor: formatearOpcion(OPCIONES_DE_DOCUMENTO, contrato.tipoDeDocumento) },
    { etiqueta: 'Detalle del documento', valor: formatearTexto(contrato.documento), largo: true },
    { etiqueta: 'Inscripción en el registro', valor: textoDeInscripcion(contrato), largo: true },
  ];
  if (contrato.estado === 'terminado') {
    datos.push(
      { etiqueta: 'Terminó el', valor: formatearFecha(contrato.fechaDeTerminacion) },
      { etiqueta: 'Motivo de la terminación', valor: formatearTexto(contrato.motivoDeTerminacion), largo: true },
    );
  }
  if (contrato.estado === 'anulado') {
    datos.push({ etiqueta: 'Motivo de la anulación', valor: formatearTexto(contrato.motivoDeAnulacion), largo: true });
  }
  return datos;
}

/** Todos los datos de la ficha de un contrato, ya con formato; sin Inventarios no se nombra lo suyo. */
export const detallesDeLaFichaDeContrato = (contrato: Contrato, conInventarios = false): DetalleDeRegistro[] => [
  ...datosPrincipales(contrato),
  ...datosDeLaRenta(contrato, conInventarios),
  ...datosDelPapelYElCierre(contrato),
  { etiqueta: 'Observaciones', valor: formatearTexto(contrato.observaciones), largo: true },
];
