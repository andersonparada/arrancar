import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaEnMonedaExtranjera } from '../../../../core/contratos/multimoneda.contratos.js';
import type { HechoDeLiquidacion } from '../../../dominio/liquidaciones-del-mes.js';
import { partidaDeDocumento } from '../../../dominio/partida-en-moneda.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { ConsultasDePartidasEnMoneda } from '../../puertos/puertos-de-partidas-en-moneda.js';

export interface DependenciasDeLasPartidas {
  consultas: ConsultasDePartidasEnMoneda;
  cargaInicial: CargaInicial;
}

/** Agrupa los hechos por documento. */
function porDocumento(hechos: readonly HechoDeLiquidacion[]): Map<string, HechoDeLiquidacion[]> {
  const grupos = new Map<string, HechoDeLiquidacion[]>();
  for (const hecho of hechos) grupos.set(hecho.documentoId, [...(grupos.get(hecho.documentoId) ?? []), hecho]);
  return grupos;
}

/**
 * Responde `multimoneda.partidas_en_moneda_extranjera`: cada cargo en moneda extranjera (pasivo) y cada nota de crédito con
 * saldo a favor (activo) que tuvo saldo o movimiento en el rango, con su valor original, su saldo en moneda al inicio y al
 * final y sus liquidaciones (pagos, notas, ajustes y apertura). Informa lo guardado, sin calcular el diferencial.
 * Un documento anulado dentro del rango con saldo pendiente se informa con una liquidación de clase `anulacion` (U-3): lo
 * que nació y se anuló en el mismo mes no deja rastro.
 */
export class ResponderPartidasEnMonedaExtranjera {
  constructor(private readonly dependencias: DependenciasDeLasPartidas) {}

  async ejecutar(
    operador: Operador,
    datos: { desde: string; hasta: string },
  ): Promise<{ partidas: PartidaEnMonedaExtranjera[] }> {
    const { consultas, cargaInicial } = this.dependencias;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const rango = { empresaId: operador.empresaId, ...datos, fechaDeInicio };
    const documentos = [...(await consultas.documentosAlFinal(rango)), ...(await consultas.anuladosEnElRango(rango))];
    if (documentos.length === 0) return { partidas: [] };
    const saldosAlInicio = await consultas.saldosAlInicio(rango);
    const hechos = porDocumento(await consultas.hechosDeLiquidacion(rango));
    const partidas: PartidaEnMonedaExtranjera[] = [];
    for (const documento of documentos) {
      const partida = partidaDeDocumento(documento, {
        rango: datos,
        fechaDeInicio,
        saldoAlInicioCentavos: saldosAlInicio.get(documento.id) ?? 0,
        hechos: hechos.get(documento.id) ?? [],
      });
      if (partida) partidas.push(partida);
    }
    return { partidas };
  }
}
