import type { DestinoDeDocumentoDeVenta } from '../../../core/contratos/libro-de-ventas.contratos.js';
import { claseDeDocumento, type TipoDeDocumento } from '../tipos-de-documento.js';
import {
  CLASES_CON_MOTIVO,
  MOTIVOS_SIN_CONTRAPRESTACION,
  clasesQueAdmite,
  esClaseDeCaja,
  llevaCuentaBancaria,
  type ClaseDeLiquidacion,
  type MomentoDeLiquidacion,
  type MotivoSinContraprestacion,
} from './clases-de-liquidacion.js';
import {
  ClaseDeCajaSinTurno,
  ClaseDeLiquidacionNoCorresponde,
  CuentaBancariaNoAplica,
  CuentaBancariaRequerida,
  DocumentoNoSeLiquida,
  FespSinSusRetenciones,
  LiquidacionConDestino,
  LiquidacionNoCuadra,
  LiquidacionRepetida,
  MontoDeLiquidacionInvalido,
  MotivoDeLiquidacionRequerido,
  MotivoSinContraprestacionInvalido,
  ReferenciaDeLiquidacionInvalida,
} from './errores-de-liquidacion.js';

const MAXIMO_DE_LA_REFERENCIA = 100;
const MAXIMO_DEL_MOTIVO = 300;

/** Cómo se liquidó un documento sin destino, o la contrapartida de su anulación. El dinero va en centavos. */
export interface LiquidacionDeDocumento {
  id: string;
  empresaId: string;
  documentoId: string;
  momento: MomentoDeLiquidacion;
  clase: ClaseDeLiquidacion;
  monto: number;
  /** Solo en `contado_banco` y `devuelto_banco`, y solo con Bancos activo. */
  cuentaBancariaId: string | null;
  referencia: string | null;
  /** Solo en `sin_contraprestacion`. */
  motivoSinContraprestacion: MotivoSinContraprestacion | null;
  motivo: string | null;
}

/** Una liquidación tal como la pide el usuario: la clase aún sin validar. */
export interface EntradaDeLiquidacion {
  clase: string;
  monto: number;
  cuentaBancariaId: string | null;
  referencia: string | null;
  motivoSinContraprestacion: string | null;
  motivo: string | null;
}

/** Lo que se sabe del documento recién armado para liquidarlo. */
export interface DocumentoALiquidar {
  id: string;
  empresaId: string;
  tipo: TipoDeDocumento;
  /** En centavos. */
  total: number;
  destino: DestinoDeDocumentoDeVenta | null;
}

export interface ContextoDeLiquidacion {
  /** Lo que suman las retenciones que nacen en la misma transacción, en centavos. */
  retencionesCentavos: number;
  /** Bancos está activo: la cuenta es obligatoria en las clases de banco. */
  tieneBancos: boolean;
  /** La liquidación llega de Ventas y cobros con un turno abierto: solo así valen las clases de caja. */
  conTurno?: boolean;
}

const sinEspacios = (texto: string | null) => (texto === null ? null : texto.trim() || null);

function exigirTextoCorto(texto: string | null, maximo: number, error: () => Error): string | null {
  const limpio = sinEspacios(texto);
  if (limpio !== null && limpio.length > maximo) throw error();
  if (texto !== null && limpio === null) throw error();
  return limpio;
}

function validarLaCuenta(clase: ClaseDeLiquidacion, entrada: EntradaDeLiquidacion, tieneBancos: boolean): void {
  if (entrada.cuentaBancariaId !== null && !(llevaCuentaBancaria(clase) && tieneBancos))
    throw new CuentaBancariaNoAplica();
  if (llevaCuentaBancaria(clase) && tieneBancos && entrada.cuentaBancariaId === null)
    throw new CuentaBancariaRequerida();
}

function validarLosMotivos(clase: ClaseDeLiquidacion, entrada: EntradaDeLiquidacion) {
  const sinContraprestacion = clase === 'sin_contraprestacion';
  const motivoFijo = entrada.motivoSinContraprestacion;
  const conocido = motivoFijo !== null && (MOTIVOS_SIN_CONTRAPRESTACION as readonly string[]).includes(motivoFijo);
  if (sinContraprestacion !== (motivoFijo !== null) || (motivoFijo !== null && !conocido)) {
    throw new MotivoSinContraprestacionInvalido();
  }
  const motivo = exigirTextoCorto(entrada.motivo, MAXIMO_DEL_MOTIVO, () => new MotivoDeLiquidacionRequerido());
  if (CLASES_CON_MOTIVO.includes(clase) && motivo === null) throw new MotivoDeLiquidacionRequerido();
  return { motivoSinContraprestacion: motivoFijo as MotivoSinContraprestacion | null, motivo };
}

/** La clase de la entrada, si el tipo del documento la admite, y su monto en centavos enteros mayor que cero. */
function claseQueAdmite(documento: DocumentoALiquidar, entrada: EntradaDeLiquidacion): ClaseDeLiquidacion {
  const admitidas = clasesQueAdmite(claseDeDocumento(documento.tipo), documento.tipo === 'recibo');
  const clase = admitidas?.find((posible) => posible === entrada.clase);
  if (!clase) throw new ClaseDeLiquidacionNoCorresponde(entrada.clase);
  if (!Number.isSafeInteger(entrada.monto) || entrada.monto <= 0) throw new MontoDeLiquidacionInvalido();
  return clase;
}

/** Valida una entrada contra el tipo del documento y la deja como liquidación de registro. */
function validarLaEntrada(
  documento: DocumentoALiquidar,
  entrada: EntradaDeLiquidacion,
  contexto: ContextoDeLiquidacion,
): LiquidacionDeDocumento {
  const clase = claseQueAdmite(documento, entrada);
  if (esClaseDeCaja(clase) && !contexto.conTurno) throw new ClaseDeCajaSinTurno(clase);
  validarLaCuenta(clase, entrada, contexto.tieneBancos);
  return {
    id: crypto.randomUUID(),
    empresaId: documento.empresaId,
    documentoId: documento.id,
    momento: 'registro',
    clase,
    monto: entrada.monto,
    cuentaBancariaId: entrada.cuentaBancariaId,
    referencia: exigirTextoCorto(
      entrada.referencia,
      MAXIMO_DE_LA_REFERENCIA,
      () => new ReferenciaDeLiquidacionInvalida(),
    ),
    ...validarLosMotivos(clase, entrada),
  };
}

function exigirQueNoSeRepita(liquidaciones: readonly LiquidacionDeDocumento[]): void {
  const llaves = new Set(liquidaciones.map((l) => `${l.clase}|${l.cuentaBancariaId ?? ''}`));
  if (llaves.size !== liquidaciones.length) throw new LiquidacionRepetida();
}

/**
 * La factura especial recibida lleva siempre sus retenciones de IVA e ISR en el mismo registro (V-L1): sin ellas, la
 * suma del documento no tiene con qué cuadrar.
 * @throws FespSinSusRetenciones
 */
function exigirLasRetencionesDeLaFesp(documento: DocumentoALiquidar, retencionesCentavos: number): void {
  if (documento.tipo === 'factura_especial_recibida' && retencionesCentavos <= 0) throw new FespSinSusRetenciones();
}

/**
 * Arma cómo se liquida un documento **sin destino** (§24.10-L2): cada clase corresponde al tipo (las de cargo, a lo que
 * carga; las de abono, a lo que abona), Σ montos + retenciones de la misma transacción = total, y cada clase (con su
 * cuenta) va una sola vez. Sin entradas no hay nada que armar.
 * @throws LiquidacionConDestino, DocumentoNoSeLiquida, ClaseDeLiquidacionNoCorresponde, MontoDeLiquidacionInvalido,
 *   LiquidacionRepetida, CuentaBancariaRequerida, CuentaBancariaNoAplica, MotivoDeLiquidacionRequerido,
 *   MotivoSinContraprestacionInvalido, ReferenciaDeLiquidacionInvalida, FespSinSusRetenciones, LiquidacionNoCuadra.
 */
export function armarLiquidaciones(
  documento: DocumentoALiquidar,
  entradas: readonly EntradaDeLiquidacion[],
  contexto: ContextoDeLiquidacion,
): LiquidacionDeDocumento[] {
  if (entradas.length === 0) return [];
  if (documento.destino !== null) throw new LiquidacionConDestino();
  if (documento.tipo === 'recibo') throw new DocumentoNoSeLiquida();
  const liquidaciones = entradas.map((entrada) => validarLaEntrada(documento, entrada, contexto));
  exigirQueNoSeRepita(liquidaciones);
  exigirLasRetencionesDeLaFesp(documento, contexto.retencionesCentavos);
  const suma = liquidaciones.reduce((acumulado, liquidacion) => acumulado + liquidacion.monto, 0);
  if (suma + contexto.retencionesCentavos !== documento.total) throw new LiquidacionNoCuadra();
  return liquidaciones;
}
