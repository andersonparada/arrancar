import { AjusteInvalido, AjusteNoPorAprobar, AnularLoPropio, AprobarLoPropio } from './errores-de-ajuste.js';
import { textoOpcional } from './plan-de-documento.js';

/** Las causas de un faltante (cantidad negativa): `sin_causa_exceptuada` es la que lleva IVA (P-3 a). */
export const CAUSAS_DE_FALTANTE = [
  'perecedero_o_vencimiento',
  'caso_fortuito',
  'robo_o_hurto',
  'sin_causa_exceptuada',
] as const;

/** Las causas de un sobrante (cantidad positiva): el sobrante propiamente dicho o la corrección de una salida de más (V-6). */
export const CAUSAS_DE_SOBRANTE = ['sobrante', 'error_de_registro'] as const;

export const CAUSAS_DE_AJUSTE = [...CAUSAS_DE_FALTANTE, ...CAUSAS_DE_SOBRANTE] as const;

/** La merma normal que el sistema separa al cerrar un conteo (INV-MERMA): es un faltante y nadie la elige a mano. */
export const CAUSA_DE_MERMA = 'merma_normal';

/** Las que admite la base: las que se escriben y la merma. */
export const CAUSAS_GUARDADAS = [...CAUSAS_DE_AJUSTE, CAUSA_DE_MERMA] as const;

export type CausaDeAjuste = (typeof CAUSAS_GUARDADAS)[number];

/** Las causas que la ley del IVA exceptúa cuando hay soporte (art. 3 num. 7): perecederos, caso fortuito y delitos. */
export const CAUSAS_EXCEPTUADAS = ['perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto'] as const;

export const ESTADOS_DE_AJUSTE = ['por_aprobar', 'aprobado', 'rechazado', 'anulado'] as const;

export type EstadoDeAjuste = (typeof ESTADOS_DE_AJUSTE)[number];

/**
 * De dónde viene un ajuste: lo escribió alguien (`manual`), nació al cerrar un inventario físico (`conteo`, INV-10), al
 * anular una venta cuya mercadería no volvió (`venta_anulada`, VCJ-4j), que nace ya aprobado, o es lo perdido al
 * producir (`produccion`, PRO-0b), que aparta la cantidad mientras espera.
 */
export const ORIGENES_DE_AJUSTE = ['manual', 'conteo', 'venta_anulada', 'produccion'] as const;

export type OrigenDeAjuste = (typeof ORIGENES_DE_AJUSTE)[number];

export const MAXIMO_DE_LINEAS_DE_AJUSTE = 200;

/** Una línea de un ajuste ya resuelta: la cantidad en la unidad base y con signo (negativa, faltante). */
export interface LineaDeAjusteEscrita {
  articuloId: string;
  loteId: string | null;
  /** Diezmilésimas de la unidad base, con signo y distinta de cero. */
  cantidad: bigint;
  causa: CausaDeAjuste;
  /** Solo en `error_de_registro`: la salida que corrige (V-6). */
  movimientoDeOrigenId: string | null;
  soporteNumero: string | null;
  /** La fecha del acta o de la denuncia; solo en un faltante con número. */
  soporteFecha?: string | null;
  /** Solo en un sobrante: su costo total en centavos, para cuando no hay ninguna entrada con costo real (§7.4). */
  costoManual: bigint | null;
  observacion: string | null;
}

export const esSobrante = (linea: Pick<LineaDeAjusteEscrita, 'cantidad'>): boolean => linea.cantidad > 0n;

/** Un faltante de causa exceptuada: solo escapa del IVA con su acta o denuncia y el archivo que la prueba (§6.8). */
export const pideSoporte = (linea: Pick<LineaDeAjusteEscrita, 'cantidad' | 'causa'>): boolean =>
  !esSobrante(linea) && (CAUSAS_EXCEPTUADAS as readonly string[]).includes(linea.causa);

function exigirCausaSegunElSigno({ cantidad, causa }: LineaDeAjusteEscrita): void {
  const esDeSobrante = (CAUSAS_DE_SOBRANTE as readonly string[]).includes(causa);
  if (cantidad > 0n && !esDeSobrante) {
    throw new AjusteInvalido('Un sobrante lleva la causa «sobrante» o «error de registro».');
  }
  if (cantidad < 0n && esDeSobrante) {
    throw new AjusteInvalido('Un faltante lleva una de las causas de faltante.');
  }
}

function exigirOrigenSegunLaCausa({ causa, movimientoDeOrigenId, costoManual }: LineaDeAjusteEscrita): void {
  if ((causa === 'error_de_registro') !== (movimientoDeOrigenId !== null)) {
    throw new AjusteInvalido('Solo el error de registro se refiere a una salida, y siempre a una.');
  }
  if (costoManual !== null && (causa !== 'sobrante' || costoManual < 0n)) {
    throw new AjusteInvalido('El costo escrito solo vale en un sobrante y no puede ser negativo.');
  }
}

/**
 * Revisa una línea de ajuste (§5.17): cantidad con signo distinto de cero, causa de acuerdo con el signo, y la salida
 * que corrige solo en el error de registro.
 * @throws AjusteInvalido si algo no se cumple.
 */
export function revisarLineaDeAjuste(linea: LineaDeAjusteEscrita): LineaDeAjusteEscrita {
  if (linea.cantidad === 0n) throw new AjusteInvalido('La cantidad de cada línea no puede ser cero.');
  if (!(CAUSAS_DE_AJUSTE as readonly string[]).includes(linea.causa))
    throw new AjusteInvalido('La causa del ajuste no es válida.');
  exigirCausaSegunElSigno(linea);
  exigirOrigenSegunLaCausa(linea);
  if (linea.soporteFecha && linea.cantidad > 0n) throw new AjusteInvalido('Un sobrante no lleva fecha de soporte.');
  return {
    ...linea,
    soporteNumero: textoOpcional(linea.soporteNumero, 'Número del soporte', 60),
    observacion: textoOpcional(linea.observacion, 'Observación', 300),
  };
}

/** @throws AjusteInvalido si no hay líneas o son demasiadas. */
export function revisarLineasDeAjuste(lineas: readonly LineaDeAjusteEscrita[]): LineaDeAjusteEscrita[] {
  if (lineas.length === 0) throw new AjusteInvalido('Agregue al menos una línea.');
  if (lineas.length > MAXIMO_DE_LINEAS_DE_AJUSTE) {
    throw new AjusteInvalido(`Un ajuste lleva hasta ${MAXIMO_DE_LINEAS_DE_AJUSTE} líneas.`);
  }
  return lineas.map(revisarLineaDeAjuste);
}

/** @throws AjusteNoPorAprobar si el ajuste ya se aprobó, rechazó o anuló. */
export function exigirPorAprobar(estado: EstadoDeAjuste): void {
  if (estado !== 'por_aprobar') throw new AjusteNoPorAprobar();
}

/**
 * La segregación de funciones: quien registró el ajuste no lo aprueba, salvo que la empresa lo permita
 * (`inventarios.ajustes.aprobar_lo_propio`), que no pida aprobación y se apruebe al registrar, o que quien pregunta
 * sea el dueño nombrado.
 * @throws AprobarLoPropio
 */
export function exigirOtroAprobador(datos: { creadoPor: string | null; aprobador: string; permitido: boolean }): void {
  exigirOtraPersona(datos, () => new AprobarLoPropio());
}

/** Las variables de la empresa sobre la segregación de funciones. */
export interface ReglasDeLoPropio {
  aprobarLoPropio: boolean;
  requiereAprobacion: boolean;
}

export const sinSegregacion = ({ aprobarLoPropio, requiereAprobacion }: ReglasDeLoPropio): boolean =>
  aprobarLoPropio || !requiereAprobacion;

/** Lo que dicen la ficha y la auditoría cuando el dueño hizo sin otra persona lo que él mismo registró. */
export const APROBADO_POR_EL_DUENO = 'Aprobado por el dueño, sin otra persona';
const HECHO_POR_EL_DUENO = 'Hecho por el dueño, sin otra persona';

const marcado = (marca: string, motivo: string | undefined): string => (motivo ? `${marca}. ${motivo}` : marca);

/** El motivo que va a la auditoría de una aprobación: la del dueño lo dice antes de lo que él escribió. */
export const motivoDeAprobacion = (motivo: string | undefined, porElDueno: boolean): string | undefined =>
  porElDueno ? marcado(APROBADO_POR_EL_DUENO, motivo) : motivo;

/** El de lo que se hace después de aprobar: anular, corregir el soporte o indicar que no se factura. */
export const motivoConLoDelDueno = (motivo: string, porElDueno: boolean): string =>
  porElDueno ? marcado(HECHO_POR_EL_DUENO, motivo) : motivo;

/** La misma segregación para lo que se hace después de aprobar, con el error que corresponda a la acción. */
export function exigirOtraPersona(
  datos: { creadoPor: string | null; aprobador: string; permitido: boolean },
  error: () => Error,
): void {
  if (!datos.permitido && datos.creadoPor === datos.aprobador) throw error();
}

/**
 * Quien registró un ajuste aprobado no lo anula: desharía solo lo que otro aprobó. Se permite con las mismas
 * variables de la aprobación y cuando lo registró y lo aprobó la misma persona. En el de una venta anulada, quien lo
 * registró es quien anuló la venta.
 * @throws AnularLoPropio
 */
export function exigirOtroAnulador(datos: {
  ajuste: { creadoPor: string | null; aprobadoPor: string | null; origen: OrigenDeAjuste };
  anulador: string;
  permitido: boolean;
}): void {
  const { creadoPor, aprobadoPor, origen } = datos.ajuste;
  if (datos.permitido || creadoPor !== datos.anulador || aprobadoPor === creadoPor) return;
  throw new AnularLoPropio(origen === 'venta_anulada');
}

/** Lo que quien aprueba un ajuste de conteo puede cambiar en una línea: su causa, su soporte y, en un sobrante, su costo. */
export interface CorreccionDeLineaDeAjuste {
  causa: CausaDeAjuste;
  soporteNumero: string | null;
  /** Centavos. */
  costoTotal: bigint | null;
}

/** La merma normal solo se conserva en la línea que ya lo es; se puede pasar a faltante, nunca al revés. */
function exigirCausaDeFaltante(antes: CausaDeAjuste | undefined, despues: CausaDeAjuste): void {
  if (despues === CAUSA_DE_MERMA) {
    if (antes === CAUSA_DE_MERMA) return;
    throw new AjusteInvalido('La merma normal la calcula el sistema: no se elige a mano.');
  }
  if (!(CAUSAS_DE_FALTANTE as readonly string[]).includes(despues)) {
    throw new AjusteInvalido('Un faltante lleva una de las causas de faltante.');
  }
}

/**
 * Revisa el cambio de una línea de un ajuste de conteo: un faltante cambia entre las causas de faltante (su costo es el
 * del método, no se escribe) y un sobrante solo lleva `sobrante` (el `error_de_registro` pide la salida que corrige) y
 * puede llevar su costo.
 * @throws AjusteInvalido si no se cumple.
 */
export function revisarCorreccionDeLinea(
  linea: Pick<LineaDeAjusteEscrita, 'cantidad'> & { causa?: CausaDeAjuste },
  cambio: CorreccionDeLineaDeAjuste,
): CorreccionDeLineaDeAjuste {
  const soporteNumero = textoOpcional(cambio.soporteNumero, 'Número del soporte', 60);
  if (esSobrante(linea)) {
    if (cambio.causa !== 'sobrante') throw new AjusteInvalido('Un sobrante del conteo lleva la causa «sobrante».');
    if (cambio.costoTotal !== null && cambio.costoTotal < 0n)
      throw new AjusteInvalido('El costo no puede ser negativo.');
    return { causa: 'sobrante', soporteNumero, costoTotal: cambio.costoTotal };
  }
  exigirCausaDeFaltante(linea.causa, cambio.causa);
  if (cambio.costoTotal !== null) throw new AjusteInvalido('El costo de un faltante lo da el método de costeo.');
  return { causa: cambio.causa, soporteNumero, costoTotal: null };
}
