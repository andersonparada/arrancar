import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CicloNoCerrado, ReaperturaConFechaCerrada } from '../../../dominio/errores-de-cierres.js';
import { CicloInvalido } from '../../../dominio/errores-de-ciclos.js';
import { CicloReabierto } from '../../../dominio/eventos-de-cierres.js';
import type { CierreDeCicloDto, VistaDeCierres } from '../../dto/cierre.dto.js';
import type { CierreVigente } from '../../puertos/cierres.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import { baseDeEventoDe, cierreParaVer, type DependenciasDeCierres } from './dependencias-de-cierres.js';

export class ReabrirCiclo {
  constructor(private readonly dependencias: DependenciasDeCierres) {}

  /**
   * Reabre un ciclo cerrado: solo si el mes del cierre sigue abierto en Contabilidad y en Inventarios. Anula en
   * Inventarios el costo adicional y la rebaja del cierre, devuelve a la liquidación su fila contraria en el auxiliar,
   * marca el cierre como revertido y deja la auditoría con el ciclo y el cierre como estaban.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CicloInvalido si falta el motivo.
   * @throws CicloNoCerrado si el ciclo no está cerrado.
   * @throws ReaperturaConFechaCerrada si el período del cierre ya está cerrado.
   * @throws ExistenciaNegativa… lo que responda Inventarios al anular su ajuste; nada queda a medias.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; motivo: string; vista: VistaDeCierres },
  ): Promise<CierreDeCicloDto> {
    const motivo = entrada.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new CicloInvalido('El motivo de la reapertura lleva de 1 a 300 caracteres.');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.reabrir(operador, { cicloId: entrada.cicloId, motivo, vista: entrada.vista }),
    );
  }

  private async reabrir(
    operador: Operador,
    entrada: { cicloId: string; motivo: string; vista: VistaDeCierres },
  ): Promise<CierreDeCicloDto> {
    const { ciclos, consultas, consultasDeCiclos, auditoria, publicadorDeEventos } = this.dependencias;
    const { cicloId, motivo, vista } = entrada;
    const ciclo = await cicloExistente(ciclos, cicloId);
    const vigente = await this.vigente(operador, { ciclo, cicloId });
    const anterior = { ciclo: await consultasDeCiclos.obtener(cicloId), cierre: await consultas.obtener(vigente.id) };
    await this.deshacer(operador, { ciclo, vigente, motivo });
    await auditoria.registrar({ recurso: 'cultivos.ciclos', registroId: cicloId, accion: 'reabrir', anterior, motivo });
    const cierre = await consultas.obtener(vigente.id);
    await publicadorDeEventos.publicar([new CicloReabierto(eventoDe(ciclo, cierre))]);
    return cierreParaVer(cierre, vista);
  }

  private async vigente(operador: Operador, entrada: { ciclo: Ciclo; cicloId: string }): Promise<CierreVigente> {
    const vigente = await this.dependencias.repositorio.vigenteDe(entrada.cicloId);
    if (!vigente || entrada.ciclo.instantanea().estado !== 'cerrado') throw new CicloNoCerrado();
    if ((await this.dependencias.fechas.primerDiaAbierto(operador, vigente.fecha)) !== null)
      throw new ReaperturaConFechaCerrada(vigente.fecha);
    return vigente;
  }

  private async deshacer(
    operador: Operador,
    entrada: { ciclo: Ciclo; vigente: CierreVigente; motivo: string },
  ): Promise<void> {
    const { ciclo, vigente, motivo } = entrada;
    const { inventario, auxiliar, repositorio, ciclos, costos, reloj } = this.dependencias;
    const dePedido = { cierreId: vigente.id, motivo };
    if (vigente.documentoAdicionalId) await inventario.anular(operador, { ...dePedido, clase: 'costo_adicional' });
    if (vigente.documentoDeRebajaId) await inventario.anular(operador, { ...dePedido, clase: 'rebaja_de_costo' });
    const hoy = await reloj.hoy(operador);
    const fecha = hoy > vigente.fecha ? hoy : vigente.fecha;
    const liquidado = await costos.montoLiquidado(vigente.id);
    const { id, localidadId, empresaId } = ciclo.instantanea();
    if (liquidado !== 0)
      await auxiliar.agregar({
        ...{ empresaId: empresaId.valor, cicloId: id.valor, localidadId, fecha },
        ...{ rubroId: null, parcelaId: null, esReversa: true },
        origen: 'liquidacion',
        origenId: vigente.id,
        montoCentavos: -liquidado,
      });
    ciclo.reabrir();
    await ciclos.guardar(ciclo);
    await repositorio.marcarRevertido({ cierreId: vigente.id, fecha, motivo });
  }
}

function eventoDe(ciclo: Ciclo, cierre: CierreDeCicloDto) {
  const centavos = (monto: string | null) => aCentavos(monto ?? '0');
  return {
    ...baseDeEventoDe(ciclo, cierre.fecha),
    cierreId: cierre.id,
    diferenciaCentavos: centavos(cierre.diferencia),
    ajustadoCentavos: centavos(cierre.ajustado),
    absorbidoCentavos: centavos(cierre.absorbido),
    aResultadosCentavos: centavos(cierre.aResultados),
    deterioroCentavos: centavos(cierre.deterioro),
    documentosDeInventarioIds: cierre.documentosDeInventarioIds,
  };
}
