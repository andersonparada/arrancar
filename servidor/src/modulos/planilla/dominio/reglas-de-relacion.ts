import { TIPOS_DE_CONTRATO } from './datos-de-puesto.js';
import {
  LARGO_MAXIMO_DEL_ACTA,
  MODALIDADES_DEL_PLAZO,
  type CausaDeFin,
  type DatosDeRelacion,
  type RatificacionDeRenuncia,
} from './datos-de-relacion.js';
import { DescripcionDelHechoRequerida, TrabajadorInvalido } from './errores-de-trabajador.js';
import { esFechaIso } from './fecha-iso.js';
import { textoAcotado } from './reglas-de-puesto.js';

const LARGO_MINIMO_DEL_HECHO = 10;
const LARGO_MAXIMO_DEL_HECHO = 300;

/** @throws TrabajadorInvalido si la fecha no es una fecha del calendario. */
export function exigirFecha(fecha: string | null, campo: string): void {
  if (fecha !== null && !esFechaIso(fecha)) throw new TrabajadorInvalido(`"${campo}" no es una fecha válida.`);
}

/** El fin estimado va con el plazo fijo y la obra determinada, nunca con el indefinido, y no antecede al inicio. */
function exigirFinEstimado(datos: DatosDeRelacion): void {
  const indefinido = datos.tipoDeContrato === 'indefinido';
  if (indefinido !== (datos.fechaDeFinEstimada === null)) {
    throw new TrabajadorInvalido(
      indefinido
        ? 'Un contrato indefinido no lleva fecha de fin estimada.'
        : 'Un contrato por plazo u obra lleva su fecha de fin estimada.',
    );
  }
  if (datos.fechaDeFinEstimada !== null && datos.fechaDeFinEstimada < datos.fechaDeInicio) {
    throw new TrabajadorInvalido('La fecha de fin estimada no puede ser anterior al inicio.');
  }
}

/** La modalidad del plazo solo con plazo fijo (CT art. 25). */
function exigirModalidad({ tipoDeContrato, modalidadDelPlazo }: DatosDeRelacion): void {
  if (modalidadDelPlazo !== null && !MODALIDADES_DEL_PLAZO.includes(modalidadDelPlazo)) {
    throw new TrabajadorInvalido('La modalidad del plazo no es válida.');
  }
  if ((tipoDeContrato === 'plazo_fijo') !== (modalidadDelPlazo !== null)) {
    throw new TrabajadorInvalido(
      tipoDeContrato === 'plazo_fijo'
        ? 'Un contrato a plazo fijo dice si vence en una fecha o al terminar un hecho.'
        : 'Solo el contrato a plazo fijo lleva modalidad del plazo.',
    );
  }
}

/** El texto del hecho sin espacios sobrantes; `null` si no hay. @throws TrabajadorInvalido si pasa de 300 letras. */
function textoDelHecho(descripcion: string | null): string | null {
  const hecho = descripcion?.trim() || null;
  if (hecho !== null && hecho.length > LARGO_MAXIMO_DEL_HECHO) {
    throw new TrabajadorInvalido(`La descripción del hecho admite hasta ${LARGO_MAXIMO_DEL_HECHO} letras.`);
  }
  return hecho;
}

/** La descripción del hecho solo con la modalidad `hecho`, de 10 a 300 letras. */
function hechoValido({ modalidadDelPlazo, descripcionDelHecho }: DatosDeRelacion): string | null {
  const hecho = textoDelHecho(descripcionDelHecho);
  if (modalidadDelPlazo !== 'hecho') {
    if (hecho !== null) throw new TrabajadorInvalido('Solo la modalidad por hecho lleva su descripción.');
    return null;
  }
  if (hecho === null || hecho.length < LARGO_MINIMO_DEL_HECHO) throw new DescripcionDelHechoRequerida();
  return hecho;
}

/** El contrato escrito se celebra y se envía a la DGT; el verbal lleva la constancia del art. 27. */
export function exigirPapelesDelContrato(
  datos: Pick<
    DatosDeRelacion,
    'contratoEscrito' | 'fechaDeCelebracion' | 'fechaDeEnvioADgt' | 'constanciaVerbalEntregadaEn'
  >,
): void {
  const { contratoEscrito, fechaDeCelebracion, fechaDeEnvioADgt, constanciaVerbalEntregadaEn } = datos;
  exigirFecha(fechaDeCelebracion, 'Fecha de celebración');
  exigirFecha(fechaDeEnvioADgt, 'Fecha de envío a la DGT');
  exigirFecha(constanciaVerbalEntregadaEn, 'Fecha de la constancia');
  if (contratoEscrito !== (fechaDeCelebracion !== null)) {
    throw new TrabajadorInvalido(
      contratoEscrito
        ? 'Un contrato escrito lleva su fecha de celebración.'
        : 'Solo un contrato escrito lleva fecha de celebración.',
    );
  }
  if (fechaDeEnvioADgt !== null && !contratoEscrito) {
    throw new TrabajadorInvalido('Solo un contrato escrito se envía a la Dirección General de Trabajo.');
  }
  if (constanciaVerbalEntregadaEn !== null && contratoEscrito) {
    throw new TrabajadorInvalido('La constancia del contrato verbal solo se entrega si el contrato no es escrito.');
  }
}

/** La antigüedad nunca es posterior al inicio de la relación (§23.7.5). */
export function exigirAntiguedad(antiguedadDesde: string, fechaDeInicio: string): void {
  exigirFecha(antiguedadDesde, 'Antigüedad desde');
  if (antiguedadDesde > fechaDeInicio) {
    throw new TrabajadorInvalido('La antigüedad no puede empezar después del inicio de la relación.');
  }
}

/** Los datos de la relación revisados: contrato, fechas y textos. */
export function validarDatosDeRelacion(datos: DatosDeRelacion): DatosDeRelacion {
  if (!TIPOS_DE_CONTRATO.includes(datos.tipoDeContrato))
    throw new TrabajadorInvalido('El tipo de contrato no es válido.');
  exigirFecha(datos.fechaDeInicio, 'Fecha de inicio');
  exigirFecha(datos.fechaDeFinEstimada, 'Fecha de fin estimada');
  exigirFinEstimado(datos);
  exigirAntiguedad(datos.antiguedadDesde, datos.fechaDeInicio);
  exigirPapelesDelContrato(datos);
  exigirModalidad(datos);
  const descripcionDelHecho = hechoValido(datos);
  return { ...datos, descripcionDelHecho, observaciones: textoAcotado(datos.observaciones, 'Observaciones', 300) };
}

/**
 * La ratificación ante la Inspección General de Trabajo solo va con renuncia o mutuo acuerdo, con fecha real y número de acta.
 * @throws TrabajadorInvalido
 */
export function validarRatificacion(
  causa: CausaDeFin,
  ratificacion: RatificacionDeRenuncia | null,
): RatificacionDeRenuncia | null {
  if (ratificacion === null) return null;
  if (causa !== 'renuncia' && causa !== 'mutuo_acuerdo') {
    throw new TrabajadorInvalido('La ratificación solo va con una renuncia o un mutuo acuerdo.');
  }
  exigirFecha(ratificacion.fecha, 'Fecha de la ratificación');
  const acta = ratificacion.acta.trim();
  if (acta.length === 0 || acta.length > LARGO_MAXIMO_DEL_ACTA) {
    throw new TrabajadorInvalido('El número de acta de la ratificación es obligatorio y admite hasta 60 caracteres.');
  }
  return { fecha: ratificacion.fecha, acta };
}
