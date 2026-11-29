import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { calcularDiferencial, type LineaDeDiferencial } from '../../dominio/calcular-diferencial.js';
import { rangoDelMes } from '../../dominio/mes.js';
import type { NombreDelMetodo } from '../../dominio/metodos/metodo-de-diferencial.js';
import {
  LEYENDA_DE_LA_SUGERENCIA,
  sugerirTratoFiscal,
  type RegimenDeLaEmpresa,
  type SugerenciaFiscal,
} from '../../dominio/sugerencia-fiscal.js';
import {
  totalizar,
  totalizarPorNaturaleza,
  type TotalesDelDiferencial,
  type TotalesPorNaturaleza,
} from '../../dominio/totales-del-diferencial.js';
import type {
  MetodoDeLaEmpresa,
  PreguntasALosModulos,
  RegimenEnLaFecha,
  TiposDelDia,
} from '../puertos/puertos-del-diferencial.js';
import { ReunidorDeTiposDelMes, type TipoDeCierreUsado } from './reunidor-de-tipos-del-mes.js';

/** La fuente de los tipos, como pide el servicio del Banguat. */
export const FUENTE_DEL_DIFERENCIAL = 'Banco de Guatemala';

interface Dependencias {
  preguntas: PreguntasALosModulos;
  tipos: TiposDelDia;
  regimen: RegimenEnLaFecha;
  metodo: MetodoDeLaEmpresa;
}

/** Mes `AAAA-MM` y, si se quiere, una sola moneda. */
export interface FiltroDelDiferencial {
  mes: string;
  moneda?: string | undefined;
}

export interface FilaDelDiferencial extends LineaDeDiferencial {
  sugerenciaDelRealizado: SugerenciaFiscal | null;
  sugerenciaDelNoRealizado: SugerenciaFiscal | null;
}

export interface ReporteDelDiferencialDto {
  mes: string;
  desde: string;
  hasta: string;
  moneda: string | null;
  metodo: NombreDelMetodo;
  filas: FilaDelDiferencial[];
  totales: TotalesDelDiferencial;
  totalesPorNaturaleza: TotalesPorNaturaleza[];
  tiposDeCierre: TipoDeCierreUsado[];
  fuente: string;
  leyendaFiscal: string;
  avisos: string[];
}

/**
 * El reporte «Diferencial cambiario» del mes (§8.4): pregunta a todos los módulos activos sus partidas en moneda
 * extranjera, las calcula con el método de la empresa (la fórmula vive en el dominio) y le suma la sugerencia fiscal
 * según el régimen vigente al cierre. Solo lee; no guarda nada (el cierre cambiario es de una fase posterior).
 */
export class ReporteDelDiferencial {
  private readonly reunidor: ReunidorDeTiposDelMes;

  constructor(private readonly dependencias: Dependencias) {
    this.reunidor = new ReunidorDeTiposDelMes(dependencias.tipos);
  }

  async ejecutar(operador: Operador, filtro: FiltroDelDiferencial): Promise<ReporteDelDiferencialDto> {
    const rango = rangoDelMes(filtro.mes);
    const { preguntas, regimen, metodo } = this.dependencias;
    const todas = await preguntas.partidas(operador, rango);
    const partidas = filtro.moneda ? todas.filter((partida) => partida.moneda === filtro.moneda) : todas;
    const tipos = await this.reunidor.reunir(partidas, rango);
    const nombreDelMetodo = await metodo.de(operador);
    const lineas = calcularDiferencial({
      metodo: nombreDelMetodo,
      partidas,
      tipos: tipos.porMoneda,
      desde: rango.desde,
    });
    const delCierre = await regimen.en(operador, rango.hasta);
    return armarReporte({ filtro, rango, metodo: nombreDelMetodo, lineas, tipos: tipos.usados, regimen: delCierre });
  }
}

function armarReporte(datos: {
  filtro: FiltroDelDiferencial;
  rango: { desde: string; hasta: string };
  metodo: NombreDelMetodo;
  lineas: LineaDeDiferencial[];
  tipos: TipoDeCierreUsado[];
  regimen: RegimenDeLaEmpresa | null;
}): ReporteDelDiferencialDto {
  const { filtro, rango, lineas, regimen } = datos;
  return {
    mes: filtro.mes,
    ...rango,
    moneda: filtro.moneda ?? null,
    metodo: datos.metodo,
    filas: lineas.map((linea) => conSugerencia(linea, regimen)),
    totales: totalizar(lineas),
    totalesPorNaturaleza: totalizarPorNaturaleza(lineas),
    tiposDeCierre: datos.tipos,
    fuente: FUENTE_DEL_DIFERENCIAL,
    leyendaFiscal: LEYENDA_DE_LA_SUGERENCIA,
    avisos: avisosDelReporte(datos.tipos, regimen),
  };
}

function conSugerencia(linea: LineaDeDiferencial, regimen: RegimenDeLaEmpresa | null): FilaDelDiferencial {
  const { naturaleza } = linea;
  return {
    ...linea,
    sugerenciaDelRealizado: sugerirTratoFiscal({
      naturaleza,
      realizado: true,
      montoCentavos: linea.realizadoCentavos,
      regimen,
    }),
    sugerenciaDelNoRealizado: sugerirTratoFiscal({
      naturaleza,
      realizado: false,
      montoCentavos: linea.noRealizadoCentavos + linea.reversionCentavos,
      regimen,
    }),
  };
}

function avisosDelReporte(tipos: readonly TipoDeCierreUsado[], regimen: RegimenDeLaEmpresa | null): string[] {
  const avisos = tipos
    .filter((tipo) => tipo.fechaDelTipo !== tipo.fecha)
    .map(
      (tipo) =>
        `El tipo de cierre de ${tipo.moneda} es el del ${tipo.fechaDelTipo}: no hay uno publicado para el ${tipo.fecha}.`,
    );
  if (!regimen) avisos.push('No se conoce el régimen fiscal de la empresa: no se sugiere el trato en el ISR.');
  return avisos;
}
