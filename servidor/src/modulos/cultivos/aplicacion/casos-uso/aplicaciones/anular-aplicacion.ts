import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Aplicacion } from '../../../dominio/aplicacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { AplicacionConRecalculoRepartido } from '../../../dominio/errores-de-aplicaciones.js';
import { AplicacionAnulada } from '../../../dominio/eventos.js';
import type { AplicacionDto, VistaDeAplicaciones } from '../../dto/aplicacion.dto.js';
import { datosDeEventoDeInsumos, filaDeInsumos, tiposDeInventarioDe } from './datos-de-aplicacion-para-otros.js';
import { cicloAbiertoParaAplicar, type DependenciasDeAplicaciones } from './dependencias-de-aplicaciones.js';
import { aplicacionParaVer } from './recortar-aplicacion.js';

export class AnularAplicacion {
  constructor(private readonly dependencias: DependenciasDeAplicaciones) {}

  /**
   * Anula la aplicación: pide a Inventarios anular su salida (los insumos vuelven a la bodega al costo con que
   * salieron), agrega al auxiliar la fila contraria (no borra nada), anuncia la anulación y deja en la auditoría la
   * aplicación como estaba, con sus costos aunque quien anula no vea costos.
   * @throws RecursoNoEncontrado si la aplicación no existe o el operador no la ve.
   * @throws AplicacionDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws AplicacionYaAnulada si ya estaba anulada.
   * @throws AplicacionInvalida si falta el motivo.
   * @throws AplicacionConRecalculoRepartido si un recálculo hecho con el ciclo cerrado ya pasó a un ciclo que salió de
   * él (mientras CU-CT-c no lo devuelva al reabrir).
   * @throws MesCerrado, ExistenciaNegativa… los que responde Inventarios; nada queda a medias.
   */
  ejecutar(
    operador: Operador,
    entrada: { aplicacionId: string; motivo: string; vista: VistaDeAplicaciones },
  ): Promise<AplicacionDto> {
    const { unidadDeTrabajo, repositorio, ciclos, consultas, reloj, inventario } = this.dependencias;
    const { aplicacionId, motivo, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const aplicacion = await repositorio.buscarBloqueando(Identificador.desde(aplicacionId));
      if (!aplicacion) throw new RecursoNoEncontrado('La aplicación');
      const ciclo = await cicloAbiertoParaAplicar(ciclos, aplicacion.instantanea().cicloId);
      const anterior = await consultas.obtener(aplicacionId);
      const hoy = await reloj.hoy(operador);
      aplicacion.anular({ fecha: hoy, motivo });
      if (await repositorio.tieneRecalculoRepartido(aplicacionId)) throw new AplicacionConRecalculoRepartido();
      await inventario.anular(operador, { aplicacionId, motivo: motivo.trim() });
      await repositorio.guardarAnulacion(aplicacion);
      await this.revertirCosto(operador, { ciclo, aplicacion, fecha: hoy });
      await this.auditar(anterior, motivo.trim());
      return aplicacionParaVer(await consultas.obtener(aplicacionId), vista);
    });
  }

  private auditar(anterior: AplicacionDto, motivo: string): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'cultivos.aplicaciones',
      registroId: anterior.id,
      accion: 'anular',
      anterior,
      motivo,
    });
  }

  /**
   * La fila contraria del auxiliar (lo que el ciclo cargó: el costo de salida y los recálculos que llegaron mientras
   * estuvo abierto, sin lo que se llevó a variación) y el aviso a los demás módulos, que lleva por renglón lo
   * mismo que cargó el ciclo (sin lo llevado a variación, que Contabilidad ya recibió en `insumos_recalculados`).
   */
  private async revertirCosto(
    operador: Operador,
    entrada: { ciclo: Ciclo; aplicacion: Aplicacion; fecha: string },
  ): Promise<void> {
    const { auxiliar, repositorio } = this.dependencias;
    const { aplicacion, fecha } = entrada;
    const variaciones = await repositorio.variacionesDe(aplicacion.id.valor);
    const cargado = aplicacion.costoTotalCentavos - [...variaciones.values()].reduce((suma, v) => suma + v, 0);
    if (cargado !== 0)
      await auxiliar.agregar(filaDeInsumos(aplicacion, { fecha, montoCentavos: -cargado, esReversa: true }));
    await this.anunciar(operador, { ...entrada, variaciones });
  }

  private async anunciar(
    operador: Operador,
    {
      ciclo,
      aplicacion,
      fecha,
      variaciones,
    }: { ciclo: Ciclo; aplicacion: Aplicacion; fecha: string; variaciones: ReadonlyMap<string, number> },
  ): Promise<void> {
    const { referencias, publicadorDeEventos } = this.dependencias;
    const articulos = await referencias.insumos(aplicacion.instantanea().renglones.map((r) => r.articuloId));
    const datos = datosDeEventoDeInsumos({
      ...{ ciclo, aplicacion, fecha, variaciones },
      empresaId: operador.empresaId,
      tiposDeInventario: tiposDeInventarioDe(articulos),
    });
    await publicadorDeEventos.publicar([new AplicacionAnulada(datos)]);
  }
}
