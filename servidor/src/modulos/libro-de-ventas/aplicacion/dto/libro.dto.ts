import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { COLUMNAS_DEL_LIBRO, esCampoDeTexto } from '../../dominio/libro/columnas-del-libro.js';
import { COLUMNAS_DE_DINERO, type FilaDelLibro, type MontosDelLibro } from '../../dominio/libro/fila-del-libro.js';
import { esLibroAuxiliar, notaDelAuxiliar } from '../../dominio/libro/tipo-de-libro.js';
import type { LibroArmado } from '../puertos/puertos-del-libro.js';

type MontosEnTexto = Record<keyof MontosDelLibro, string>;

export interface FilaDelLibroDto extends MontosEnTexto {
  documentoId: string;
  numeroDeFila: number;
  fecha: string;
  tipoDte: string | null;
  serie: string | null;
  numero: string;
  nit: string | null;
  nombre: string;
  anulado: boolean;
  esAnexo: boolean;
  documentoQueModifica: string | null;
}

export interface LibroDto {
  periodo: string;
  regimenIva: string;
  tipoDeLibro: string;
  titulo: string;
  /** Auxiliar sin folios (primario y pecuario, pequeño contribuyente): solo el PDF sin emitir. */
  auxiliar: boolean;
  /** Nota que el PDF auxiliar lleva al pie; nula si no lleva. */
  nota: string | null;
  empresa: { nombre: string; nit: string | null };
  columnas: Array<{ titulo: string; campo: string; esTexto: boolean }>;
  filas: FilaDelLibroDto[];
  resumen: {
    totales: MontosEnTexto;
    porTipoDte: Array<{ tipoDte: string | null; cantidad: number; total: string }>;
    debitoFiscalDelPeriodo: string;
    cantidadDeOperaciones: number;
    montoDeOperaciones: string;
    anulados: number;
  };
  avisos: string[];
  /** Facturas de otro mes: informativas, fuera de los totales. */
  deOtroMes: string[];
}

function montosEnTexto(montos: MontosDelLibro): MontosEnTexto {
  return Object.fromEntries(COLUMNAS_DE_DINERO.map((c) => [c, deCentavos(montos[c])])) as MontosEnTexto;
}

const dtoDeFila = (fila: FilaDelLibro): FilaDelLibroDto => ({
  documentoId: fila.documentoId,
  numeroDeFila: fila.numeroDeFila,
  fecha: fila.fecha,
  tipoDte: fila.tipoDte,
  serie: fila.serie,
  numero: fila.numero,
  nit: fila.nit,
  nombre: fila.nombre,
  anulado: fila.anulado,
  esAnexo: fila.esAnexo,
  documentoQueModifica: fila.documentoQueModifica,
  ...montosEnTexto(fila),
});

function dtoDelResumen({ resumen }: LibroArmado['libro']): LibroDto['resumen'] {
  return {
    totales: montosEnTexto(resumen.totales),
    porTipoDte: resumen.porTipoDte.map((g) => ({ ...g, total: deCentavos(g.total) })),
    debitoFiscalDelPeriodo: deCentavos(resumen.debitoFiscalDelPeriodo),
    cantidadDeOperaciones: resumen.cantidadDeOperaciones,
    montoDeOperaciones: deCentavos(resumen.montoDeOperaciones),
    anulados: resumen.anulados,
  };
}

/** El libro tal como lo ve la pantalla: montos como texto con dos decimales. */
export function dtoDelLibro(armado: LibroArmado, avisos: string[]): LibroDto {
  const { libro, empresa } = armado;
  return {
    periodo: armado.periodo.slice(0, 7),
    regimenIva: armado.regimenIva,
    tipoDeLibro: libro.tipoDeLibro,
    titulo: armado.titulo,
    auxiliar: esLibroAuxiliar(armado.regimenIva),
    nota: notaDelAuxiliar(armado.regimenIva),
    empresa,
    columnas: COLUMNAS_DEL_LIBRO[libro.tipoDeLibro].map((c) => ({
      titulo: c.titulo,
      campo: c.campo,
      esTexto: esCampoDeTexto(c.campo),
    })),
    filas: libro.filas.map(dtoDeFila),
    resumen: dtoDelResumen(libro),
    avisos,
    deOtroMes: armado.deOtroMes,
  };
}
