import {
  FORMAS_DE_PAGO,
  SEXOS,
  TIPOS_DE_CUENTA,
  type ContextoDelTercero,
  type CuentaBancaria,
  type DatosDeTrabajador,
} from './datos-de-trabajador.js';
import { CuentaSinDpi, EdadMinima, MotivoSinIgssRequerido, TrabajadorInvalido } from './errores-de-trabajador.js';
import { esFechaIso } from './fecha-iso.js';
import { textoAcotado } from './reglas-de-puesto.js';

const CODIGO = /^[A-Z0-9-]{1,12}$/;
const AFILIACION = /^[0-9]{1,13}$/;
const CUENTA = /^[0-9A-Za-z-]{4,30}$/;
const CODIGO_DE_GEOGRAFIA = /^\d{2}$/;
const MAYORIA_DE_EDAD = 18;

function exigirOpcion(valor: string, validas: readonly string[], campo: string): void {
  if (!validas.includes(valor)) throw new TrabajadorInvalido(`"${campo}" no es una opción válida.`);
}

/** ¿Cumple al menos `anios` años a la fecha dada? Fechas `AAAA-MM-DD`: la comparación de texto es la del calendario. */
export function cumpleAnios(nacimiento: string, fecha: string, anios = MAYORIA_DE_EDAD): boolean {
  const limite = `${Number(nacimiento.slice(0, 4)) + anios}${nacimiento.slice(4)}`;
  return limite <= fecha;
}

/** @throws EdadMinima si la persona no tiene 18 años a la fecha de inicio de su relación. */
export function exigirMayorDeEdad(nacimiento: string | null, fechaDeInicio: string): void {
  if (nacimiento !== null && !cumpleAnios(nacimiento, fechaDeInicio)) throw new EdadMinima();
}

function fechaDeNacimientoValida(fecha: string | null): string | null {
  if (fecha === null) return null;
  if (!esFechaIso(fecha)) throw new TrabajadorInvalido('La fecha de nacimiento no es una fecha válida.');
  return fecha;
}

function exigirAfiliacion(datos: DatosDeTrabajador): { numero: string | null; motivo: string | null } {
  if (datos.afiliadoIgss) {
    const numero = textoAcotado(datos.numeroDeAfiliacion, 'Número de afiliación', 13);
    if (numero !== null && !AFILIACION.test(numero)) {
      throw new TrabajadorInvalido('El número de afiliación al IGSS lleva solo dígitos (hasta 13).');
    }
    return { numero, motivo: null };
  }
  const motivo = textoAcotado(datos.motivoSinIgss, 'Motivo', 300);
  if (motivo === null || motivo.length < 10) throw new MotivoSinIgssRequerido();
  return { numero: null, motivo };
}

/** La cuenta con sus textos recortados; sin DPI no hay cuenta bancaria. */
function cuentaValida(cuenta: CuentaBancaria | null, contexto: ContextoDelTercero): CuentaBancaria | null {
  if (cuenta === null) return null;
  if (!contexto.tieneDpi) throw new CuentaSinDpi();
  const banco = textoAcotado(cuenta.banco, 'Banco', 60);
  const numero = textoAcotado(cuenta.numeroDeCuenta, 'Número de cuenta', 30);
  exigirOpcion(cuenta.tipoDeCuenta, TIPOS_DE_CUENTA, 'Tipo de cuenta');
  if (banco === null || numero === null || !CUENTA.test(numero)) {
    throw new TrabajadorInvalido('Escriba el banco y el número de cuenta (de 4 a 30 letras o dígitos).');
  }
  return { banco, tipoDeCuenta: cuenta.tipoDeCuenta, numeroDeCuenta: numero };
}

function exigirForma(datos: DatosDeTrabajador, cuenta: CuentaBancaria | null): void {
  exigirOpcion(datos.formaDePago, FORMAS_DE_PAGO, 'Forma de pago');
  if (datos.formaDePago === 'transferencia' && cuenta === null) {
    throw new TrabajadorInvalido('El pago por transferencia necesita la cuenta bancaria.');
  }
}

function exigirIdentificacion(datos: DatosDeTrabajador): void {
  exigirOpcion(datos.sexo, SEXOS, 'Sexo');
  if (
    !CODIGO_DE_GEOGRAFIA.test(datos.vecindadDepartamentoCodigo) ||
    !CODIGO_DE_GEOGRAFIA.test(datos.vecindadMunicipioCodigo)
  ) {
    throw new TrabajadorInvalido('Elija el municipio de vecindad.');
  }
  if (datos.nacionalidad !== 'GT') {
    throw new TrabajadorInvalido('Por ahora solo se registran trabajadores guatemaltecos.');
  }
  exigirFamilia(datos);
}

/** Los hijos van de 0 a 40 y solo una trabajadora es madre. */
function exigirFamilia(datos: DatosDeTrabajador): void {
  if (datos.esMadre && datos.sexo !== 'F') {
    throw new TrabajadorInvalido('Solo una trabajadora puede marcarse como madre.');
  }
  if (datos.hijos !== null && (!Number.isInteger(datos.hijos) || datos.hijos < 0 || datos.hijos > 40)) {
    throw new TrabajadorInvalido('El número de hijos va de 0 a 40.');
  }
}

/**
 * Los datos revisados y limpios. La mayoría de edad a la fecha de inicio la revisa quien tiene la relación
 * (`exigirMayorDeEdad`).
 * @throws TrabajadorInvalido, MotivoSinIgssRequerido o CuentaSinDpi si un dato no cumple las reglas.
 */
export function validarDatosDeTrabajador(datos: DatosDeTrabajador, contexto: ContextoDelTercero): DatosDeTrabajador {
  const codigo = datos.codigo.trim().toUpperCase();
  if (!CODIGO.test(codigo)) throw new TrabajadorInvalido('El código lleva de 1 a 12 letras, dígitos o guiones.');
  exigirIdentificacion(datos);
  const afiliacion = exigirAfiliacion(datos);
  const cuenta = cuentaValida(datos.cuenta, contexto);
  exigirForma(datos, cuenta);
  return {
    ...datos,
    codigo,
    fechaDeNacimiento: fechaDeNacimientoValida(datos.fechaDeNacimiento),
    estadoCivil: textoAcotado(datos.estadoCivil, 'Estado civil', 20),
    numeroDeAfiliacion: afiliacion.numero,
    motivoSinIgss: afiliacion.motivo,
    cuenta,
  };
}

/** Faltan datos: el DPI en Terceros o la fecha de nacimiento (el sexo y el municipio son obligatorios). */
export function tieneDatosIncompletos(datos: DatosDeTrabajador, contexto: ContextoDelTercero): boolean {
  return !contexto.tieneDpi || datos.fechaDeNacimiento === null;
}
