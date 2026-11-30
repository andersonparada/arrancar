import {
  CLASES_DE_CONTRATO,
  LADOS_DE_CONTRATO,
  QUIENES_PAGAN_EL_IUSI,
  TIPOS_DE_DOCUMENTO_DE_CONTRATO,
  type DatosDeContrato,
  type DocumentacionDeContrato,
} from './datos-de-contrato.js';
import { ContratoInvalido } from './errores-de-contrato.js';
import { rentaValida } from './renta-de-contrato.js';
import { textoOpcional } from './reglas-de-parcela.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Una fecha `AAAA-MM-DD` que existe. */
export function fechaDeContratoValida(fecha: string, campo: string): string {
  if (!FECHA.test(fecha) || Number.isNaN(Date.parse(fecha))) {
    throw new ContratoInvalido(`"${campo}" no es una fecha válida.`);
  }
  return fecha;
}

function enLista<Valor extends string>(lista: readonly Valor[], valor: Valor, campo: string): Valor {
  if (!lista.includes(valor)) throw new ContratoInvalido(`"${campo}" no está en la lista.`);
  return valor;
}

/** La documentación: el papel y la inscripción (la fecha va si y solo si está inscrito). */
function documentacionValida(datos: DocumentacionDeContrato): DocumentacionDeContrato {
  const tipo = datos.tipoDeDocumento;
  const fecha = datos.fechaDeInscripcion;
  if (datos.inscrito !== (fecha !== null)) {
    throw new ContratoInvalido('La fecha de inscripción va si y solo si el contrato está inscrito.');
  }
  return {
    tipoDeDocumento: tipo === null ? null : enLista(TIPOS_DE_DOCUMENTO_DE_CONTRATO, tipo, 'Tipo de documento'),
    documento: textoOpcional(datos.documento, 'Documento', 300),
    inscrito: datos.inscrito,
    fechaDeInscripcion: fecha === null ? null : fechaDeContratoValida(fecha, 'Fecha de inscripción'),
    datosDeInscripcion: textoOpcional(datos.datosDeInscripcion, 'Datos de inscripción', 150),
  };
}

function vigencia(datos: DatosDeContrato): Pick<DatosDeContrato, 'fechaDeInicio' | 'fechaDeFin'> {
  const fechaDeInicio = fechaDeContratoValida(datos.fechaDeInicio, 'Inicio');
  const fechaDeFin = datos.fechaDeFin === null ? null : fechaDeContratoValida(datos.fechaDeFin, 'Fin');
  if (fechaDeFin !== null && fechaDeFin <= fechaDeInicio) {
    throw new ContratoInvalido('El fin del contrato debe ser posterior a su inicio.');
  }
  return { fechaDeInicio, fechaDeFin };
}

/**
 * Los datos del contrato limpios y coherentes: listas, fechas, renta según la clase y documentación.
 * @throws ContratoInvalido o RentaIncoherenteConLaClase si algo no sirve.
 */
export function datosValidosDeContrato(datos: DatosDeContrato): DatosDeContrato {
  const clase = enLista(CLASES_DE_CONTRATO, datos.clase, 'Clase');
  return {
    localidadId: datos.localidadId,
    clase,
    lado: enLista(LADOS_DE_CONTRATO, datos.lado, 'Lado'),
    contraparteId: datos.contraparteId,
    ...vigencia(datos),
    prorrogaAutomatica: datos.prorrogaAutomatica,
    ...rentaValida(clase, datos),
    iusiACargoDe: enLista(QUIENES_PAGAN_EL_IUSI, datos.iusiACargoDe, 'IUSI a cargo de'),
    ...documentacionValida(datos),
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
  };
}
