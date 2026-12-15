import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearOpcion, formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Condicion, FichaDeTrabajador, Relacion, Trabajador } from '../../servicios/trabajadores.api';
import { textoDeLaJornada, textoDelSalario } from '../puestos/detalles-de-puesto';
import { NOMBRES_CORTOS_DE_TIPO_DE_PAGO } from '../puestos/opciones-de-puesto';
import {
  OPCIONES_DE_CAUSA_DE_FIN,
  OPCIONES_DE_ESTADO_CIVIL,
  OPCIONES_DE_FORMA_DE_PAGO,
  OPCIONES_DE_SEXO,
  OPCIONES_DE_TIPO_DE_CONTRATO,
  OPCIONES_DE_TIPO_DE_CUENTA,
} from './opciones-de-trabajador';

/** Los nombres que la ficha necesita de otras listas (si el usuario no las puede ver, quedan vacíos). */
export interface NombresDeReferencia {
  localidades: Map<string, string>;
  grupos: Map<string, string>;
  /** «Municipio, Departamento» de la vecindad, si ya se trajo. */
  vecindad: string | null;
}

export const SIN_NOMBRES: NombresDeReferencia = { localidades: new Map(), grupos: new Map(), vecindad: null };

const nombreDe = (nombres: Map<string, string>, id: string | null): string =>
  formatearTexto(id === null ? null : (nombres.get(id) ?? null));

/** Lo que muestra la tarjeta del trabajador en la lista. */
export function detallesDeLaTarjeta(trabajador: Trabajador): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Código', valor: trabajador.codigo },
    { etiqueta: 'IGSS', valor: trabajador.afiliadoIgss ? 'Afiliado' : 'Sin IGSS' },
    { etiqueta: 'Se le paga', valor: formatearOpcion(OPCIONES_DE_FORMA_DE_PAGO, trabajador.formaDePago) },
  ];
}

/** El texto de los hijos: «Sin dato» si no se anotaron. */
const textoDeHijos = (hijos: number | null): string => (hijos === null ? formatearTexto(null) : String(hijos));

/** La fecha de nacimiento, o la nota de que se declaró la mayoría de edad. */
function textoDelNacimiento(trabajador: Trabajador): string {
  if (trabajador.fechaDeNacimiento) return formatearFecha(trabajador.fechaDeNacimiento);
  return trabajador.mayoriaDeclarada ? 'No se sabe (se declaró que es mayor de edad)' : formatearTexto(null);
}

/** La cuenta en una línea: «Banrural · Monetaria · ••••1234». */
export function textoDeLaCuenta(trabajador: Pick<Trabajador, 'cuenta'>): string {
  const { cuenta } = trabajador;
  if (cuenta === null) return formatearTexto(null);
  return `${cuenta.banco} · ${formatearOpcion(OPCIONES_DE_TIPO_DE_CUENTA, cuenta.tipoDeCuenta)} · ${cuenta.numeroDeCuenta}`;
}

/** Los datos personales de la ficha, ya con formato. */
export function detallesDelTrabajador(trabajador: Trabajador, nombres: NombresDeReferencia): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Código', valor: trabajador.codigo },
    { etiqueta: 'Sexo', valor: formatearOpcion(OPCIONES_DE_SEXO, trabajador.sexo) },
    { etiqueta: 'Nació', valor: textoDelNacimiento(trabajador) },
    { etiqueta: 'Estado civil', valor: formatearOpcion(OPCIONES_DE_ESTADO_CIVIL, trabajador.estadoCivil) },
    { etiqueta: 'Hijos', valor: textoDeHijos(trabajador.hijos) },
    { etiqueta: 'Vecindad', valor: formatearTexto(nombres.vecindad) },
    { etiqueta: 'Localidad', valor: nombreDe(nombres.localidades, trabajador.localidadId) },
    { etiqueta: 'Grupo de pago', valor: nombreDe(nombres.grupos, trabajador.grupoDePagoId) },
    { etiqueta: 'Se le paga', valor: formatearOpcion(OPCIONES_DE_FORMA_DE_PAGO, trabajador.formaDePago) },
    { etiqueta: 'Cuenta', valor: textoDeLaCuenta(trabajador) },
  ];
  if (trabajador.sexo === 'F')
    detalles.splice(5, 0, { etiqueta: 'Madre trabajadora', valor: formatearSiNo(trabajador.esMadre) });
  return detalles;
}

/** La afiliación al IGSS de la ficha. */
export function detallesDeLaAfiliacion(trabajador: Trabajador): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Afiliado al IGSS', valor: formatearSiNo(trabajador.afiliadoIgss) },
  ];
  if (trabajador.afiliadoIgss) {
    detalles.push({ etiqueta: 'Número de afiliación', valor: formatearTexto(trabajador.numeroDeAfiliacion) });
  } else {
    detalles.push({ etiqueta: 'Motivo', valor: formatearTexto(trabajador.motivoSinIgss), largo: true });
  }
  return detalles;
}

/** La relación más reciente primero. */
export const ordenarRelaciones = (relaciones: Relacion[]): Relacion[] =>
  [...relaciones].sort((a, b) => b.fechaDeInicio.localeCompare(a.fechaDeInicio));

/** La condición más reciente primero. */
export const ordenarCondiciones = (condiciones: Condicion[]): Condicion[] =>
  [...condiciones].sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde));

/** La relación que sigue abierta, si hay. */
export const relacionVigente = (ficha: Pick<FichaDeTrabajador, 'relaciones'>): Relacion | null =>
  ficha.relaciones.find((relacion) => relacion.fechaDeFin === null) ?? null;

/** La condición que rige hoy en la relación vigente: la más reciente que no ha cerrado. */
export function condicionVigente(ficha: Pick<FichaDeTrabajador, 'relaciones' | 'condiciones'>): Condicion | null {
  const relacion = relacionVigente(ficha);
  if (relacion === null) return null;
  return (
    ordenarCondiciones(ficha.condiciones).find((c) => c.relacionId === relacion.id && c.vigenteHasta === null) ?? null
  );
}

/** La última condición de la relación (la única que se puede corregir o eliminar). */
export const ultimaCondicionDe = (
  ficha: Pick<FichaDeTrabajador, 'condiciones'>,
  relacionId: string,
): Condicion | null =>
  ordenarCondiciones(ficha.condiciones).find((condicion) => condicion.relacionId === relacionId) ?? null;

/** El período de una relación: «Del 2 de enero de 2026 al 5 de marzo» o «Desde …, sigue vigente». */
export function periodoDeLaRelacion(relacion: Relacion): string {
  const desde = formatearFecha(relacion.fechaDeInicio);
  return relacion.fechaDeFin ? `Del ${desde} al ${formatearFecha(relacion.fechaDeFin)}` : `Desde ${desde}, vigente`;
}

/** Qué se sabe de los papeles del contrato: el envío a la DGT (escrito) o la constancia (verbal), o que falta. */
function detallesDePapeles(relacion: Relacion): DetalleDeRegistro[] {
  if (relacion.contratoEscrito) {
    const fecha = relacion.fechaDeEnvioADgt;
    return [{ etiqueta: 'Enviado a la DGT', valor: fecha ? formatearFecha(fecha) : 'Sin enviar' }];
  }
  const fecha = relacion.constanciaVerbalEntregadaEn;
  return [{ etiqueta: 'Constancia verbal', valor: fecha ? formatearFecha(fecha) : 'Sin entregar' }];
}

/** Los datos de una relación laboral para su tarjeta. */
export function detallesDeLaRelacion(relacion: Relacion): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Contrato', valor: formatearOpcion(OPCIONES_DE_TIPO_DE_CONTRATO, relacion.tipoDeContrato) },
    { etiqueta: 'Antigüedad desde', valor: formatearFecha(relacion.antiguedadDesde) },
    { etiqueta: 'Contrato escrito', valor: formatearSiNo(relacion.contratoEscrito) },
  ];
  detalles.push(...detallesDePapeles(relacion));
  if (relacion.fechaDeFinEstimada) {
    detalles.push({ etiqueta: 'Fin estimado', valor: formatearFecha(relacion.fechaDeFinEstimada) });
  }
  if (relacion.descripcionDelHecho) {
    detalles.push({ etiqueta: 'Termina con', valor: relacion.descripcionDelHecho, largo: true });
  }
  if (relacion.causaDeFin) {
    detalles.push({ etiqueta: 'Terminó por', valor: formatearOpcion(OPCIONES_DE_CAUSA_DE_FIN, relacion.causaDeFin) });
  }
  return detalles;
}

/** Los datos de una condición. El salario solo lo ve quien tiene `planilla.montos.ver`. */
export function detallesDeLaCondicion(
  condicion: Condicion,
  nombres: NombresDeReferencia,
  verMontos: boolean,
): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Puesto', valor: condicion.nombreDelPuesto },
    { etiqueta: 'Cómo se paga', valor: NOMBRES_CORTOS_DE_TIPO_DE_PAGO[condicion.tipoDePago] },
    { etiqueta: 'Jornada', valor: textoDeLaJornada(condicion) },
    { etiqueta: 'Localidad', valor: nombreDe(nombres.localidades, condicion.localidadId) },
    { etiqueta: 'Grupo de pago', valor: nombreDe(nombres.grupos, condicion.grupoDePagoId) },
  ];
  if (verMontos) detalles.splice(2, 0, { etiqueta: 'Salario', valor: textoDelSalario(condicion) });
  if (condicion.fechaDeEnvioADgt) {
    detalles.push({ etiqueta: 'Enviada a la DGT', valor: formatearFecha(condicion.fechaDeEnvioADgt) });
  }
  return detalles;
}

/** El período de una condición: «Desde el 1 de enero» o «Del 1 de enero al 30 de junio». */
export function periodoDeLaCondicion(condicion: Condicion): string {
  const desde = formatearFecha(condicion.vigenteDesde);
  return condicion.vigenteHasta ? `Del ${desde} al ${formatearFecha(condicion.vigenteHasta)}` : `Desde ${desde}`;
}
