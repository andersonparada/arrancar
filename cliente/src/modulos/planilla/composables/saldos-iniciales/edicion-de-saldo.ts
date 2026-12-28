import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type {
  DatosDeSaldoInicial,
  DatosParaGuardar,
  SaldoInicial,
  SaldoInicialNuevo,
} from '../../servicios/saldos-iniciales.api';
import { TODOS_LOS_CAMPOS, type CampoDeSaldo } from './campos-de-saldo';
import { confirmacionesDe, erroresDeConfirmacion } from './pendientes-en-cero';

/** Lo que muestra cada campo de la ventana mientras se carga o corrige el saldo de una persona. */
export interface EdicionDeSaldo {
  abierta: boolean;
  /** El saldo que se corrige; `null` al cargar uno nuevo. */
  id: string | null;
  trabajadorId: string | null;
  /** Para decir de quién es el saldo al corregirlo. */
  trabajadorNombre: string;
  montos: Record<CampoDeSaldo, string>;
  /** Quien guarda confirma que un pendiente del período anterior en Q0 se pagó en su totalidad. */
  confirmaciones: { aguinaldo: boolean; bono14: boolean };
  /** El día de corte del saldo (`aaaa-mm-dd`), para avisar si Q0 es raro en esa fecha; `null` si no se sabe. */
  corte: string | null;
}

const MONTOS_VACIOS = (): Record<CampoDeSaldo, string> =>
  Object.fromEntries(TODOS_LOS_CAMPOS.map((campo) => [campo.clave, ''])) as Record<CampoDeSaldo, string>;

/** La ventana abierta y vacía para cargar el saldo de una persona; con `trabajadorId` ya viene elegida. */
export const edicionNueva = (trabajadorId: string | null = null, corte: string | null = null): EdicionDeSaldo => ({
  abierta: true,
  id: null,
  trabajadorId,
  trabajadorNombre: '',
  montos: MONTOS_VACIOS(),
  confirmaciones: { aguinaldo: false, bono14: false },
  corte,
});

/** Un cero se ve vacío para que lo escrito destaque, salvo donde vacío quiere decir «sin revisar». */
function textoDelCampo(valor: string | null, conservaCero: boolean): string {
  const texto = textoDeEdicion(valor);
  if (texto === '' || Number(texto) !== 0) return texto;
  return conservaCero ? '0' : '';
}

/** La ventana abierta con lo cargado. */
export function edicionDe(saldo: SaldoInicial): EdicionDeSaldo {
  const montos = MONTOS_VACIOS();
  for (const { clave, conservaCero } of TODOS_LOS_CAMPOS) {
    montos[clave] = textoDelCampo(saldo[clave], conservaCero ?? false);
  }
  return {
    abierta: true,
    id: saldo.id,
    trabajadorId: saldo.trabajadorId,
    trabajadorNombre: saldo.trabajadorNombre,
    montos,
    // Lo que está guardado en Q0 ya se confirmó al guardarlo: no se pregunta dos veces.
    confirmaciones: {
      aguinaldo: Number(saldo.aguinaldoPendientePeriodoAnterior) === 0,
      bono14: Number(saldo.bono14PendientePeriodoAnterior) === 0,
    },
    corte: saldo.fechaDeCorte,
  };
}

/** Solo lo escrito: lo que se deja vacío lo toma el servidor como cero. */
export function montosEscritos(edicion: EdicionDeSaldo): Partial<DatosDeSaldoInicial> {
  const datos: Partial<DatosDeSaldoInicial> = {};
  for (const { clave } of TODOS_LOS_CAMPOS) {
    const texto = sinMiles(edicion.montos[clave].trim());
    if (texto) datos[clave] = texto;
  }
  return datos;
}

/** Lo que se envía al guardar: los montos escritos y las confirmaciones de lo pendiente en Q0. */
export const datosParaGuardar = (edicion: EdicionDeSaldo): DatosParaGuardar => ({
  ...montosEscritos(edicion),
  ...confirmacionesDe(edicion),
});

/** Lo que se manda al cargar. */
export const datosParaCargar = (edicion: EdicionDeSaldo): SaldoInicialNuevo => ({
  trabajadorId: edicion.trabajadorId ?? '',
  ...datosParaGuardar(edicion),
});

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const ES_ENTERO = /^\d+(\.0{1,2})?$/;
const EN_DIAS_COMPLETOS = new Set<string>(TODOS_LOS_CAMPOS.filter((c) => c.diasCompletos).map(({ clave }) => clave));
const EN_DIAS = new Set<string>(TODOS_LOS_CAMPOS.filter((c) => c.esDias).map(({ clave }) => clave));
/** Lo que cabe en la columna de días. */
const MAXIMO_DE_DIAS = 999.99;

/** Qué está mal en una cantidad de días: se dice en su casilla y con sus palabras, no como si fuera dinero. */
function errorDeDias(clave: string, valor: string): string | null {
  if (EN_DIAS_COMPLETOS.has(clave) && !ES_ENTERO.test(valor)) return 'Escriba días completos, sin decimales.';
  if (!ES_DECIMAL.test(valor)) return 'Escriba los días con hasta dos decimales, por ejemplo 5.5.';
  return Number(valor) > MAXIMO_DE_DIAS ? 'Son demasiados días: el máximo es 999.99.' : null;
}

/** Qué está mal en lo escrito, o nada. */
function errorDelMonto(clave: string, valor: string): string | null {
  if (EN_DIAS.has(clave)) return errorDeDias(clave, valor);
  return ES_DECIMAL.test(valor) ? null : 'Escriba un monto con hasta dos decimales, por ejemplo 1250.50.';
}

/** Errores por campo que se pueden ver sin el servidor: falta la persona o un número no se entiende. */
export function erroresDeSaldo(edicion: EdicionDeSaldo): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.id && !edicion.trabajadorId) errores.trabajadorId = 'Elija la persona.';
  for (const [clave, valor] of Object.entries(montosEscritos(edicion))) {
    const error = valor === null ? null : errorDelMonto(clave, String(valor));
    if (error) errores[clave] = error;
  }
  return { ...errores, ...erroresDeConfirmacion(edicion) };
}
