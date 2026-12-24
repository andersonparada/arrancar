import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import type { EmpresaDeCalculo } from './calculo/entrada.js';
import { esFechaIso } from './fecha-iso.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO, type ActividadDeSalarioMinimo } from './salario-minimo.js';

/**
 * Cómo está la empresa ante el IGSS: `inscrita` (cotiza y retiene), `en_tramite` (cotiza y retiene, con aviso) o
 * `no_inscrita` (el motor no calcula ni retiene el IGSS laboral: descontar una cuota que no llega es retención indebida).
 */
export const ESTADOS_DE_INSCRIPCION = ['inscrita', 'en_tramite', 'no_inscrita'] as const;

export type EstadoDeInscripcion = (typeof ESTADOS_DE_INSCRIPCION)[number];

/** Los datos del patrono ante el IGSS, el IRTRA, el INTECAP y el Ministerio de Trabajo (una fila por empresa). */
export interface DatosPatronales {
  estadoDeInscripcion: EstadoDeInscripcion;
  fechaDeTramite: string | null;
  numeroPatronal: string | null;
  fechaDeInscripcion: string | null;
  aplicaIrtra: boolean;
  motivoSinIrtra: string | null;
  aplicaIntecap: boolean;
  motivoSinIntecap: string | null;
  actividadPredeterminada: ActividadDeSalarioMinimo;
  libroDeSalariosAutorizacion: string | null;
}

/** Un dato patronal no cumple sus reglas. */
export class DatosPatronalesInvalidos extends DatoInvalido {
  readonly codigo = 'datos_patronales_invalidos';
}

/** Lo que vale mientras la empresa no los registre: sin inscripción, con IRTRA e INTECAP y actividad no agrícola. */
export const DATOS_PATRONALES_POR_OMISION: DatosPatronales = {
  estadoDeInscripcion: 'no_inscrita',
  fechaDeTramite: null,
  numeroPatronal: null,
  fechaDeInscripcion: null,
  aplicaIrtra: true,
  motivoSinIrtra: null,
  aplicaIntecap: true,
  motivoSinIntecap: null,
  actividadPredeterminada: 'no_agricola',
  libroDeSalariosAutorizacion: null,
};

/** Lo de los datos patronales que decide el cálculo de las cuotas. */
export const empresaDeCalculo = ({
  estadoDeInscripcion,
  aplicaIrtra,
  aplicaIntecap,
}: DatosPatronales): EmpresaDeCalculo => ({ estadoDeInscripcion, aplicaIrtra, aplicaIntecap });

const NUMERO_PATRONAL = /^[0-9]{1,12}$/;

const textoDe = (valor: string | null): string | null => valor?.trim() || null;

function exigirLargo(valor: string | null, campo: string, rango: [number, number]): void {
  if (valor !== null && (valor.length < rango[0] || valor.length > rango[1])) {
    throw new DatosPatronalesInvalidos(`"${campo}" lleva de ${rango[0]} a ${rango[1]} caracteres.`);
  }
}

function exigirFecha(valor: string | null, campo: string): void {
  if (valor !== null && !esFechaIso(valor)) throw new DatosPatronalesInvalidos(`"${campo}" no es una fecha válida.`);
}

function exigirNumeroPatronal({ numeroPatronal }: DatosPatronales): void {
  if (numeroPatronal !== null && !NUMERO_PATRONAL.test(numeroPatronal)) {
    throw new DatosPatronalesInvalidos('El número patronal lleva solo dígitos (hasta 12).');
  }
}

function exigirInscripcion(datos: DatosPatronales): void {
  const { estadoDeInscripcion: estado, numeroPatronal, fechaDeInscripcion, fechaDeTramite } = datos;
  if (estado === 'inscrita' && (numeroPatronal === null || fechaDeInscripcion === null)) {
    throw new DatosPatronalesInvalidos('Una empresa inscrita lleva su número patronal y la fecha de inscripción.');
  }
  if (estado === 'en_tramite' && fechaDeTramite === null) {
    throw new DatosPatronalesInvalidos('Una empresa con la inscripción en trámite lleva la fecha en que la inició.');
  }
  if (estado === 'no_inscrita' && fechaDeTramite !== null) {
    throw new DatosPatronalesInvalidos('Una empresa no inscrita no lleva fecha de trámite.');
  }
}

/** Cada cuota que la empresa dice no pagar lleva su motivo. */
function exigirMotivosDeExencion(datos: DatosPatronales): void {
  const exenciones = [
    { cuota: 'IRTRA', aplica: datos.aplicaIrtra, motivo: datos.motivoSinIrtra },
    { cuota: 'INTECAP', aplica: datos.aplicaIntecap, motivo: datos.motivoSinIntecap },
  ];
  for (const { cuota, aplica, motivo } of exenciones) {
    if (!aplica && motivo === null) {
      throw new DatosPatronalesInvalidos(
        `Escriba el motivo por el que la empresa no paga ${cuota} (10 a 300 caracteres).`,
      );
    }
    exigirLargo(motivo, `Motivo sin ${cuota}`, [10, 300]);
  }
}

/**
 * Los datos limpios y coherentes entre sí: el estado de la inscripción pide o rechaza el número, la fecha de
 * inscripción y la de trámite; sin IRTRA o sin INTECAP hace falta el motivo (y si se paga, no se guarda).
 * @throws DatosPatronalesInvalidos si algún dato no cumple.
 */
export function validarDatosPatronales(datos: DatosPatronales): DatosPatronales {
  const limpios: DatosPatronales = {
    ...datos,
    numeroPatronal: textoDe(datos.numeroPatronal),
    motivoSinIrtra: datos.aplicaIrtra ? null : textoDe(datos.motivoSinIrtra),
    motivoSinIntecap: datos.aplicaIntecap ? null : textoDe(datos.motivoSinIntecap),
    libroDeSalariosAutorizacion: textoDe(datos.libroDeSalariosAutorizacion),
  };
  if (!ESTADOS_DE_INSCRIPCION.includes(limpios.estadoDeInscripcion)) {
    throw new DatosPatronalesInvalidos('El estado de la inscripción no es válido.');
  }
  if (!ACTIVIDADES_DE_SALARIO_MINIMO.includes(limpios.actividadPredeterminada)) {
    throw new DatosPatronalesInvalidos('La actividad predeterminada no es válida.');
  }
  exigirFecha(limpios.fechaDeTramite, 'Fecha de trámite');
  exigirFecha(limpios.fechaDeInscripcion, 'Fecha de inscripción');
  exigirNumeroPatronal(limpios);
  exigirInscripcion(limpios);
  exigirMotivosDeExencion(limpios);
  exigirLargo(limpios.libroDeSalariosAutorizacion, 'Autorización del libro de salarios', [1, 60]);
  return limpios;
}
