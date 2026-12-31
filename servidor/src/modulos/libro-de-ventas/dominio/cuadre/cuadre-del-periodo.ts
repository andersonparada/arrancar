import type { EstadoDeDte, MotivoDeBloqueo } from '../bandeja/estado-de-dte.js';
import type { TipoDeDocumento, TipoDte } from '../tipos-de-documento.js';

/** Un DTE de la bandeja tal como lo dice la SAT; el dinero va en centavos. */
export interface DteDelCuadre {
  id: string;
  autorizacionFel: string;
  tipoDte: TipoDte;
  serie: string;
  numero: string;
  fechaEmision: string;
  nombreReceptor: string;
  total: number;
  iva: number;
  estado: EstadoDeDte;
  motivoDeDescarte: string | null;
  motivoDeBloqueo: MotivoDeBloqueo | null;
  anuladoEnLaSatEl: string | null;
}

/** Por qué un DTE vigente en la SAT aparece como «sin registrar». */
export type RazonDeSinRegistrar = 'por_registrar' | 'anulado_en_el_libro' | 'en_otro_periodo';

/**
 * Un DTE vigente en la SAT que el libro del mes no tiene bien: sin registrar (o descartado), registrado en un
 * documento que se anuló en el libro, o registrado en el libro de otro mes (`periodoDelLibro`).
 */
export interface DteSinRegistrar extends DteDelCuadre {
  razon: RazonDeSinRegistrar;
  /** El documento donde quedó registrado; nulo si sigue en la bandeja. */
  documentoId: string | null;
  /** `AAAA-MM-01` del documento; nulo si no hay documento. */
  periodoDelLibro: string | null;
}

/** Un DTE de la SAT junto con el documento del libro que lo registró (sus montos, en centavos). */
export interface DteConDocumento extends DteDelCuadre {
  documentoId: string;
  totalDelLibro: number;
  ivaDelLibro: number;
}

/** Un documento vigente con autorización FEL que la SAT no tiene en lo importado. */
export interface DocumentoSinDte {
  id: string;
  tipo: TipoDeDocumento;
  tipoDte: TipoDte | null;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  nombreReceptor: string;
  total: number;
  iva: number;
}

/** Una de las listas del cuadre: las primeras filas y cuántas hay en total. */
export interface SeccionDelCuadre<T> {
  filas: T[];
  total: number;
}

/** Lo que la infraestructura lee del mes; el dominio solo lo reúne y avisa. */
export interface LecturaDelCuadre {
  periodo: string;
  /** Cuántos DTE de la bandeja tienen fecha de emisión en el mes. */
  dteDelMes: number;
  /** Cuándo se subió el último archivo que tocó el mes (`AAAA-MM-DD`). */
  ultimaImportacion: string | null;
  declarado: boolean;
  /** El último día para declarar el IVA del mes. */
  vencimientoDeLaDeclaracion: string;
  sinRegistrar: SeccionDelCuadre<DteSinRegistrar>;
  anuladosEnLaSat: SeccionDelCuadre<DteConDocumento>;
  montosDistintos: SeccionDelCuadre<DteConDocumento>;
  sinDte: SeccionDelCuadre<DocumentoSinDte>;
  /** Lo que la SAT muestra de más o de menos por facturas de otro mes: no es una diferencia. */
  deOtroMes: string[];
}

/** Un DTE anulado en la SAT que sigue vigente en el libro; `rectificar` es cierto si el mes ya se declaró (V-11). */
export interface AnuladoEnLaSatYVigente extends DteConDocumento {
  rectificar: boolean;
}

export interface CuadreDelPeriodo {
  periodo: string;
  hayCarga: boolean;
  declarado: boolean;
  vencimientoDeLaDeclaracion: string;
  ultimaImportacion: string | null;
  /** El archivo se subió antes del vencimiento: la SAT todavía podía cambiar los DTE. */
  importacionNoDefinitiva: boolean;
  sinRegistrar: SeccionDelCuadre<DteSinRegistrar>;
  sinDte: SeccionDelCuadre<DocumentoSinDte>;
  anuladosEnLaSat: SeccionDelCuadre<AnuladoEnLaSatYVigente>;
  montosDistintos: SeccionDelCuadre<DteConDocumento>;
  /** No hay ninguna diferencia (y hay algo importado con qué comparar). */
  cuadra: boolean;
  avisos: string[];
  deOtroMes: string[];
}

const sinFilas = <T>(): SeccionDelCuadre<T> => ({ filas: [], total: 0 });

const aDiaMesAnio = (fecha: string): string => fecha.split('-').reverse().join('/');

function avisosDelCuadre(cuadre: Omit<CuadreDelPeriodo, 'avisos'>): string[] {
  if (!cuadre.hayCarga) {
    return ['No hay DTE emitidos de este mes en la bandeja: suba el archivo de la SAT para poder cuadrar.'];
  }
  const avisos: string[] = [];
  if (cuadre.importacionNoDefinitiva) {
    const subido = aDiaMesAnio(cuadre.ultimaImportacion!);
    const vence = aDiaMesAnio(cuadre.vencimientoDeLaDeclaracion);
    avisos.push(
      `El archivo se subió el ${subido}, antes del vencimiento de la declaración (${vence}): hasta entonces la SAT puede cambiar los DTE. Vuelva a subirlo después de esa fecha para que el cuadre sea definitivo.`,
    );
  }
  if (cuadre.declarado && !cuadre.cuadra) {
    avisos.push('Este mes ya se declaró y el libro no cuadra con la SAT: corrija lo que falta y rectifique ese mes.');
  }
  return avisos;
}

const conMarcaDeRectificar = (
  seccion: SeccionDelCuadre<DteConDocumento>,
  declarado: boolean,
): SeccionDelCuadre<AnuladoEnLaSatYVigente> => ({
  total: seccion.total,
  filas: seccion.filas.map((fila) => ({ ...fila, rectificar: declarado })),
});

/**
 * Reúne las diferencias entre lo que la SAT dice haber recibido del contribuyente (la bandeja de DTE emitidos) y el
 * libro del mes. Sin nada importado del mes no se compara: los documentos con FEL «que la SAT no tiene» no tendrían
 * sentido. Un DTE anulado en la SAT de un mes **ya declarado** lleva «rectificar ese mes» (V-11).
 */
export function armarElCuadre(lectura: LecturaDelCuadre): CuadreDelPeriodo {
  const hayCarga = lectura.dteDelMes > 0;
  const base = {
    periodo: lectura.periodo,
    hayCarga,
    declarado: lectura.declarado,
    vencimientoDeLaDeclaracion: lectura.vencimientoDeLaDeclaracion,
    ultimaImportacion: lectura.ultimaImportacion,
    importacionNoDefinitiva:
      lectura.ultimaImportacion !== null && lectura.ultimaImportacion <= lectura.vencimientoDeLaDeclaracion,
    sinRegistrar: lectura.sinRegistrar,
    sinDte: hayCarga ? lectura.sinDte : sinFilas<DocumentoSinDte>(),
    anuladosEnLaSat: conMarcaDeRectificar(lectura.anuladosEnLaSat, lectura.declarado),
    montosDistintos: lectura.montosDistintos,
    deOtroMes: lectura.deOtroMes,
  };
  const diferencias =
    base.sinRegistrar.total + base.sinDte.total + base.anuladosEnLaSat.total + base.montosDistintos.total;
  const cuadre = { ...base, cuadra: hayCarga && diferencias === 0 };
  return { ...cuadre, avisos: avisosDelCuadre(cuadre) };
}
