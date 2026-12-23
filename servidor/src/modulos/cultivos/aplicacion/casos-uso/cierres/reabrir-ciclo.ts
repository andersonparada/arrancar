import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CicloNoCerrado, ReaperturaConFechaCerrada } from '../../../dominio/errores-de-cierres.js';
import { CicloInvalido } from '../../../dominio/errores-de-ciclos.js';
import { CicloReabierto } from '../../../dominio/eventos-de-cierres.js';
import type { CierreDeCicloDto, ResultadoDeCierreDto, VistaDeCierres } from '../../dto/cierre.dto.js';
import type { CierreVigente } from '../../puertos/cierres.js';
import { avisoDeCosechasTrasElCierre } from './aviso-de-cosechas-tras-el-cierre.js';
import { avisoDeRepartosSinLaPlantacion } from './aviso-de-repartos-sin-la-plantacion.js';
import { devolverAlCiclo } from './devolver-al-ciclo.js';
import { ajustesDeRentaAnulados } from './eventos-de-ajuste-de-renta.js';
import { devolverLaPlantacion } from './plantacion-del-cierre.js';
import { avisoDeLoDevuelto } from '../variacion/aviso-de-lo-devuelto.js';
import { devolverLaVariacion, paraAuditar, type VariacionDevuelta } from '../variacion/devolver-la-variacion.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import { baseDeEventoDe, cierreParaVer, type DependenciasDeCierres } from './dependencias-de-cierres.js';

export class ReabrirCiclo {
  constructor(private readonly dependencias: DependenciasDeCierres) {}

  /**
   * Reabre un ciclo cerrado: solo si el mes del cierre sigue abierto en Contabilidad y en Inventarios. Anula en
   * Inventarios el costo adicional y la rebaja del cierre, devuelve a la liquidación su fila contraria en el auxiliar,
   * marca el cierre como revertido (y devuelve a `en_formacion` la plantación que se perdió) y deja la auditoría con el
   * ciclo y el cierre como estaban. Antes comprueba que la parcela siga libre de la siembra a la fecha del cierre (con
   * `cultivos.cierre.reabrir_con_parcela_ocupada`); un traslape permitido sale como aviso. Si el ciclo salió de una
   * división, o tiene recálculos que llegaron cerrado, lo que estaba en variación de producción vuelve a él.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CicloInvalido si falta el motivo.
   * @throws CicloNoCerrado si el ciclo no está cerrado.
   * @throws ReaperturaConFechaCerrada si el período del cierre ya está cerrado.
   * @throws ParcelaOcupadaAlReabrir, PlantacionNuevaEnLaParcela o ReaperturaRechazadaPorConfiguracion si la parcela ya se ocupó.
   * @throws ExistenciaNegativa… lo que responda Inventarios al anular su ajuste; nada queda a medias.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; motivo: string; vista: VistaDeCierres },
  ): Promise<ResultadoDeCierreDto> {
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
  ): Promise<ResultadoDeCierreDto> {
    const { ciclos, consultas, consultasDeCiclos } = this.dependencias;
    const { cicloId, motivo, vista } = entrada;
    const ciclo = await cicloExistente(ciclos, cicloId);
    const vigente = await this.vigente(operador, { ciclo, cicloId });
    const avisos = await this.dependencias.reapertura.comprobar(operador, { ciclo, hasta: vigente.fecha });
    avisos.push(...(await this.repartosSinLaFormacion(operador, { ciclo, desde: vigente.fecha })));
    avisos.push(...(await avisoDeCosechasTrasElCierre(this.dependencias.costos, cicloId)));
    const anterior = { ciclo: await consultasDeCiclos.obtener(cicloId), cierre: await consultas.obtener(vigente.id) };
    await this.deshacer(operador, { ciclo, vigente, cierre: anterior.cierre, motivo });
    const devuelta = await devolverLaVariacion(this.dependencias, operador, ciclo);
    avisos.push(...avisoDeLoDevuelto(devuelta, { cicloId, verCostos: vista.verCostos }));
    await this.auditar({ cicloId, motivo, anterior: { ...anterior, variacionDevuelta: paraAuditar(devuelta) } });
    const cierre = await consultas.obtener(vigente.id);
    await this.anunciar({ ciclo, cierre, vigente, devuelta });
    return { cierre: cierreParaVer(cierre, vista), avisos };
  }

  private auditar(entrada: { cicloId: string; motivo: string; anterior: unknown }): Promise<void> {
    const { cicloId: registroId, motivo, anterior } = entrada;
    const accion = { recurso: 'cultivos.ciclos', registroId, accion: 'reabrir' } as const;
    return this.dependencias.auditoria.registrar({ ...accion, anterior, motivo });
  }

  /** Los ajustes de renta anulados y lo devuelto de la variación van antes que la reapertura, que ya los cuenta. */
  private async anunciar(entrada: {
    ciclo: Ciclo;
    cierre: CierreDeCicloDto;
    vigente: CierreVigente;
    devuelta: VariacionDevuelta;
  }): Promise<void> {
    const { repositorio, publicadorDeEventos } = this.dependencias;
    const { ciclo, cierre, vigente, devuelta } = entrada;
    const deRenta = await repositorio.ajustesDe(vigente.id);
    const anulados = ajustesDeRentaAnulados(deRenta, { ciclo, fecha: vigente.fecha });
    await publicadorDeEventos.publicar([
      ...anulados,
      ...devuelta.eventos,
      new CicloReabierto({ ...eventoDe(ciclo, cierre), ...vigente.desglose }),
    ]);
  }

  /** Una formación reabierta avisa de los repartos hechos sin ella desde la fecha del cierre. */
  private async repartosSinLaFormacion(operador: Operador, entrada: { ciclo: Ciclo; desde: string }) {
    if (entrada.ciclo.instantanea().clase !== 'formacion') return [];
    const hasta = await this.dependencias.reloj.hoy(operador);
    return avisoDeRepartosSinLaPlantacion(this.dependencias.repartos, { ...entrada, hasta });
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
    entrada: { ciclo: Ciclo; vigente: CierreVigente; cierre: CierreDeCicloDto; motivo: string },
  ): Promise<void> {
    const { ciclo, vigente, cierre, motivo } = entrada;
    const { inventario, repositorio, ciclos, reloj } = this.dependencias;
    const dePedido = { cierreId: vigente.id, motivo };
    if (vigente.documentoAdicionalId) await inventario.anular(operador, { ...dePedido, clase: 'costo_adicional' });
    if (vigente.documentoDeRebajaId) await inventario.anular(operador, { ...dePedido, clase: 'rebaja_de_costo' });
    // La reversa rige en la fecha del cierre que se revierte (corte del período); hoy es solo la fecha de registro.
    await devolverAlCiclo(this.dependencias, { ciclo, vigente, cierre, fecha: vigente.fecha });
    await devolverLaPlantacion(this.dependencias, { ciclo, motivo });
    ciclo.reabrir({ conCorte: ciclo.instantanea().clase !== 'formacion' });
    await ciclos.guardar(ciclo);
    await repositorio.marcarRevertido({ cierreId: vigente.id, fecha: await reloj.hoy(operador), motivo });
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
