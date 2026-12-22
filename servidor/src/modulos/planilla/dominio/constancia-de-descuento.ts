import type { DatosDeDescuento, SubtipoDeDeuda, TipoDeConstancia } from './datos-de-descuento.js';
import { SUBTIPOS_DE_DEUDA } from './datos-de-descuento.js';
import { ConstanciaObligatoria, DanosSinAceptacionNiSentencia } from './errores-de-constancia.js';
import { llevaPlazoMinimo, MINIMO_LEGAL_DE_PERIODOS } from './plazo-del-descuento.js';
import { DescuentoInvalido } from './errores-de-descuento.js';
import { esFechaIso } from './fecha-iso.js';

/** La constancia que pide cada subtipo de deuda con el patrono (`docs/modulos/diseno-planilla.md` §37.3, regla fija). */
const TIPO_POR_SUBTIPO = {
  prestamo: 'documento_firmado',
  tienda_o_comisariato: 'documento_de_venta',
  danos: 'aceptacion_escrita',
} as const satisfies Record<SubtipoDeDeuda, string>;

const largoValido = (texto: string): boolean => texto.trim().length >= 1 && texto.trim().length <= 60;

/** El subtipo solo va en la deuda con el patrono, y allí es obligatorio. */
function validarSubtipo(datos: DatosDeDescuento): void {
  const { subtipoDeDeuda: subtipo } = datos;
  if (datos.clase !== 'deuda_con_el_patrono') {
    if (subtipo !== null) throw new DescuentoInvalido('El subtipo es solo de la deuda con el patrono.');
    return;
  }
  if (subtipo === null || !SUBTIPOS_DE_DEUDA.includes(subtipo)) {
    throw new ConstanciaObligatoria(
      'Elija el subtipo de la deuda: préstamo, tienda o comisariato, o daños.',
      'subtipoDeDeuda',
    );
  }
}

/** Número y fecha del documento: al menos uno, el número hasta 60 letras y la fecha real. */
function validarDocumento(datos: DatosDeDescuento): void {
  const { constancia } = datos;
  if (constancia === null) return;
  if (constancia.numero === null && constancia.fecha === null) {
    throw new ConstanciaObligatoria('Escriba el número o la fecha del documento de la constancia.', 'constanciaNumero');
  }
  if (constancia.numero !== null && !largoValido(constancia.numero)) {
    throw new DescuentoInvalido('El número de la constancia va de 1 a 60 letras.');
  }
  if (constancia.fecha !== null && !esFechaIso(constancia.fecha)) {
    throw new DescuentoInvalido('La fecha de la constancia no es válida.');
  }
}

/** Los daños: aceptación escrita o sentencia con su número de expediente. */
function validarConstanciaDeDanos(datos: DatosDeDescuento): void {
  const constancia = datos.constancia;
  const esAceptacion = constancia?.tipo === 'aceptacion_escrita';
  const esSentencia = constancia?.tipo === 'sentencia' && constancia.numero !== null;
  if (!esAceptacion && !esSentencia) throw new DanosSinAceptacionNiSentencia();
}

/** La constancia de la deuda con el patrono según su subtipo. */
function validarConstanciaDeLaDeuda(datos: DatosDeDescuento): void {
  const subtipo = datos.subtipoDeDeuda;
  if (subtipo === 'danos') return validarConstanciaDeDanos(datos);
  const esperada = TIPO_POR_SUBTIPO[subtipo ?? 'prestamo'];
  if (datos.constancia?.tipo !== esperada) {
    const documento = subtipo === 'tienda_o_comisariato' ? 'el documento de venta' : 'el documento firmado';
    throw new ConstanciaObligatoria(`Esta deuda necesita como constancia ${documento}.`, 'constanciaTipo');
  }
  if (subtipo === 'tienda_o_comisariato' && datos.constancia.numero === null) {
    throw new ConstanciaObligatoria('Escriba el número del documento de venta.', 'constanciaNumero');
  }
}

/** Lo voluntario y lo sindical se descuenta solo con el papel que lo pide (CT arts. 99 y 100; §37.20, punto 11). */
const PAPEL_POR_CLASE: Partial<Record<DatosDeDescuento['clase'], { tipos: TipoDeConstancia[]; nombre: string }>> = {
  cuota_sindical: {
    tipos: ['solicitud_del_sindicato', 'autorizacion_del_trabajador'],
    nombre: 'la solicitud del sindicato o la cooperativa, o la autorización del trabajador',
  },
  prestamo_de_tercero: { tipos: ['autorizacion_del_trabajador'], nombre: 'la autorización del trabajador' },
  otro_voluntario: { tipos: ['autorizacion_del_trabajador'], nombre: 'la autorización del trabajador' },
};

/** El embargo no lleva constancia; el anticipo, solo el documento firmado (aumento de deuda). */
function validarConstanciaDeLasDemas(datos: DatosDeDescuento): void {
  const { constancia } = datos;
  const papel = PAPEL_POR_CLASE[datos.clase];
  if (papel) {
    if (constancia && papel.tipos.includes(constancia.tipo)) return;
    throw new ConstanciaObligatoria(`Este descuento necesita como constancia ${papel.nombre}.`, 'constanciaTipo');
  }
  if (constancia === null) return;
  const admite = datos.clase === 'anticipo' && constancia.tipo === 'documento_firmado';
  if (!admite) throw new DescuentoInvalido('Esta clase de descuento no lleva constancia.');
}

/** Los períodos mínimos del plan: solo el anticipo y la deuda por daños los llevan, de 5 en adelante (§37.19). */
function validarPeriodosDelPlan(datos: DatosDeDescuento): void {
  const periodos = datos.periodosMinimosDelPlan;
  if (!llevaPlazoMinimo(datos)) {
    if (periodos !== null) {
      throw new DescuentoInvalido('Los períodos mínimos del plan son solo del anticipo y de la deuda por daños.');
    }
    return;
  }
  if (periodos === null || !Number.isInteger(periodos) || periodos < MINIMO_LEGAL_DE_PERIODOS) {
    throw new DescuentoInvalido('El plan lleva al menos cinco períodos (CT art. 99).');
  }
}

/**
 * Las reglas fijas del subtipo, la constancia y el plan: la deuda con el patrono lleva subtipo y la constancia de su
 * subtipo (CT arts. 61, 62 y 99); lo voluntario y lo sindical, su papel; el embargo, ninguna.
 * @throws ConstanciaObligatoria, DanosSinAceptacionNiSentencia o DescuentoInvalido.
 */
export function validarConstanciaYPlan(datos: DatosDeDescuento): void {
  validarSubtipo(datos);
  validarPeriodosDelPlan(datos);
  validarDocumento(datos);
  if (datos.clase === 'deuda_con_el_patrono') validarConstanciaDeLaDeuda(datos);
  else validarConstanciaDeLasDemas(datos);
}
