import {
  claseDeCargoEquivalente,
  claseDeDevolucion,
  esClaseDeContado,
  esClaseSinDinero,
  type ClaseDeLiquidacion,
} from './clases-de-liquidacion.js';
import {
  CuentaBancariaRequerida,
  EleccionDeAnulacionInvalida,
  ReferenciaDeLiquidacionInvalida,
} from './errores-de-liquidacion.js';
import type { LiquidacionDeDocumento } from './liquidacion-de-documento.js';

const MAXIMO_DE_LA_REFERENCIA = 100;

/** Lo que el usuario escoge al anular un documento que se cobró de contado: devolverlo o dejarlo a favor del cliente. */
export interface EleccionDeAnulacion {
  destinoDelDinero: 'devolver' | 'saldo_a_favor';
  /** Para devolver por banco: la cuenta de donde sale; sin dato, la misma por donde entró. */
  cuentaBancariaId: string | null;
  referencia: string | null;
}

export interface ContextoDeLaAnulacion {
  eleccion: EleccionDeAnulacion | null;
  /** Lo que aún se debe de `por_cobrar_sin_cartera`, en centavos. */
  saldoPendienteSinCartera: number;
  /** Lo de `saldo_a_favor_sin_cartera` que ya pasó a la cartera: lo anula ella y el libro no lo revierte. */
  bajasDeSaldoAFavor?: number;
  tieneBancos: boolean;
  /** La anulación ocurre dentro de un turno abierto; sin él, la caja se devuelve por valores por depositar. */
  conTurno?: boolean;
}

/** Los componentes del saldo de «Clientes sin auxiliar» de un documento (§24.10-L1), en centavos. */
export interface ComponentesDelSaldoSinCartera {
  /** La clase `por_cobrar_sin_cartera` de su registro. */
  porCobrar: number;
  /** Lo dado de baja con `ingreso_a_cartera` y todavía vigente. */
  bajasVigentes: number;
  /** Lo que rebajaron sus notas de crédito vigentes con `rebaja_por_cobrar_sin_cartera`. */
  rebajasDeNotas: number;
  /** Lo que suman sus retenciones vigentes. */
  retencionesVigentes: number;
  /** Lo que ya sumaban las retenciones al registrarse (total − liquidado): lo demás llegó después. */
  retencionesAlRegistrar: number;
}

/**
 * Lo que queda por cobrar sin cartera: lo registrado menos las bajas, lo que rebajaron las notas y **la diferencia, con
 * su signo**, entre las retenciones de hoy y las que ya había al registrar (una esperada que se anula o baja devuelve
 * deuda). Puede quedar negativo: la cartera tiene de más. Sin nada por cobrar al registrar, es cero.
 */
export function saldoPendienteSinCartera(componentes: ComponentesDelSaldoSinCartera): number {
  if (componentes.porCobrar === 0) return 0;
  const porRetenciones = componentes.retencionesVigentes - componentes.retencionesAlRegistrar;
  return componentes.porCobrar - componentes.bajasVigentes - componentes.rebajasDeNotas - porRetenciones;
}

type Contrapartida = Omit<LiquidacionDeDocumento, 'id' | 'momento'>;

/** Junta las filas de una misma clase y cuenta (el único de la tabla). */
function agrupar(filas: readonly Contrapartida[]): LiquidacionDeDocumento[] {
  const porLlave = new Map<string, LiquidacionDeDocumento>();
  for (const fila of filas) {
    const llave = `${fila.clase}|${fila.cuentaBancariaId ?? ''}`;
    const previa = porLlave.get(llave);
    if (previa) previa.monto += fila.monto;
    else porLlave.set(llave, { ...fila, id: crypto.randomUUID(), momento: 'anulacion' });
  }
  return [...porLlave.values()];
}

const copia = (fila: LiquidacionDeDocumento, cambios: Partial<Contrapartida>): Contrapartida => ({
  empresaId: fila.empresaId,
  documentoId: fila.documentoId,
  clase: fila.clase,
  monto: fila.monto,
  cuentaBancariaId: fila.cuentaBancariaId,
  referencia: fila.referencia,
  motivoSinContraprestacion: fila.motivoSinContraprestacion,
  motivo: fila.motivo,
  ...cambios,
});

function referenciaValida(referencia: string | null): string | null {
  const limpia = referencia?.trim() || null;
  if (limpia !== null && limpia.length > MAXIMO_DE_LA_REFERENCIA) throw new ReferenciaDeLiquidacionInvalida();
  return limpia;
}

/** Sin turno no hay caja que devolver: el efectivo sale de valores por depositar. */
const devolucionSegunElTurno = (clase: ClaseDeLiquidacion, contexto: ContextoDeLaAnulacion): ClaseDeLiquidacion =>
  clase === 'devuelto_caja' && !contexto.conTurno ? 'devuelto_valores_por_depositar' : clase;

/** La devolución de lo que entró por una clase de contado: la clase la fija el dominio según el medio. */
function devolucionDe(fila: LiquidacionDeDocumento, contexto: ContextoDeLaAnulacion): Contrapartida {
  const eleccion = contexto.eleccion!;
  const clase = devolucionSegunElTurno(claseDeDevolucion(fila.clase)!, contexto);
  const cuenta =
    contexto.tieneBancos && clase === 'devuelto_banco' ? (eleccion.cuentaBancariaId ?? fila.cuentaBancariaId) : null;
  if (contexto.tieneBancos && clase === 'devuelto_banco' && cuenta === null) throw new CuentaBancariaRequerida();
  return copia(fila, { clase, cuentaBancariaId: cuenta, referencia: referenciaValida(eleccion.referencia) });
}

/** Lo recibido de contado vuelve como devolución o queda como saldo a favor; sin elección no se escribe nada («Por clasificar»). */
function deLoRecibidoDeContado(fila: LiquidacionDeDocumento, contexto: ContextoDeLaAnulacion): Contrapartida[] {
  const { eleccion } = contexto;
  if (eleccion === null) return [];
  if (eleccion.destinoDelDinero === 'devolver') return [devolucionDe(fila, contexto)];
  if (eleccion.destinoDelDinero !== 'saldo_a_favor') throw new EleccionDeAnulacionInvalida();
  return [
    copia(fila, {
      clase: 'saldo_a_favor_sin_cartera',
      cuentaBancariaId: null,
      referencia: referenciaValida(eleccion.referencia),
    }),
  ];
}

function deUnCargo(fila: LiquidacionDeDocumento, contexto: ContextoDeLaAnulacion): Contrapartida[] {
  if (fila.clase === 'por_cobrar_sin_cartera') {
    const saldo = contexto.saldoPendienteSinCartera;
    return saldo > 0 ? [copia(fila, { clase: 'rebaja_por_cobrar_sin_cartera', monto: saldo })] : [];
  }
  if (esClaseSinDinero(fila.clase)) return [copia(fila, {})];
  return esClaseDeContado(fila.clase) ? deLoRecibidoDeContado(fila, contexto) : [];
}

/** La nota revierte lo registrado menos lo que ya se ingresó a la cartera; en cero no se escribe fila. */
function deUnAbono(fila: LiquidacionDeDocumento, contexto: ContextoDeLaAnulacion): Contrapartida[] {
  const ingresado = fila.clase === 'saldo_a_favor_sin_cartera' ? (contexto.bajasDeSaldoAFavor ?? 0) : 0;
  const monto = fila.monto - ingresado;
  const clase: ClaseDeLiquidacion = claseDeCargoEquivalente(fila.clase);
  return monto > 0 ? [copia(fila, { clase, monto })] : [];
}

/**
 * Las filas que se escriben al anular un documento sin destino (§24.10-L6), cada una con la clase contraria a la que
 * tenía al registrarse:
 * - lo `por_cobrar_sin_cartera` sale por su saldo pendiente (lo dado de baja con `ingreso_a_cartera` lo resuelve la cartera);
 * - lo sin dinero va con la misma clase y `momento = 'anulacion'`;
 * - lo recibido de contado se devuelve (la clase de devolución la fija el dominio) o queda como saldo a favor; sin
 *   elección no se escribe nada y la anulación queda «Por clasificar»;
 * - en una nota (abono) se escriben las clases de cargo equivalentes, sin elegir nada y sin lo ya ingresado.
 * @throws EleccionDeAnulacionInvalida, CuentaBancariaRequerida, ReferenciaDeLiquidacionInvalida.
 */
export function armarLiquidacionesDeAnulacion(
  registradas: readonly LiquidacionDeDocumento[],
  contexto: ContextoDeLaAnulacion & { esAbono: boolean },
): LiquidacionDeDocumento[] {
  const delRegistro = registradas.filter((fila) => fila.momento === 'registro');
  const filas = delRegistro.flatMap((fila) =>
    contexto.esAbono ? deUnAbono(fila, contexto) : deUnCargo(fila, contexto),
  );
  return agrupar(filas);
}
