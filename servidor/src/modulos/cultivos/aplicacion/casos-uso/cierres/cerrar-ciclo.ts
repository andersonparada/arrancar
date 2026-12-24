import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirCuadreConElAuxiliar } from '../../../dominio/cuadre-de-la-liquidacion.js';
import { FaltaLaManoDeObra } from '../../../dominio/errores-de-cierres.js';
import { laboresSinPagar } from '../../../dominio/mano-de-obra-estimada.js';
import type { ManoDeObraDePlanilla } from '../../puertos/mano-de-obra.js';
import { ArticuloDeRentaSinResolver } from '../../../dominio/errores-de-ajuste-de-renta.js';
import type { DesgloseDelCierre } from '../../../dominio/desglose-del-cierre.js';
import { CicloCerrado } from '../../../dominio/eventos-de-cierres.js';
import type { ResultadoDeCierreDto, SolicitudDeCierre, VistaDeCierres } from '../../dto/cierre.dto.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import { ajustesDeRentaDelCierre } from './eventos-de-ajuste-de-renta.js';
import { ajustarEnInventarios, type AjusteEnInventarios } from './ajustar-en-inventarios.js';
import { baseDeEventoDe, cierreParaVer, type DependenciasDeCierres } from './dependencias-de-cierres.js';
import { desglosarElCierre } from './desglosar-el-cierre.js';
import { metodoDelCierre } from './metodo-del-cierre.js';
import { guardarElCierre } from './guardar-el-cierre.js';
import { perderLaPlantacion } from './plantacion-del-cierre.js';
import { PreparadorDelCierre, type CierrePreparado } from './preparar-cierre.js';

export class CerrarCiclo {
  private readonly preparador: PreparadorDelCierre;

  constructor(private readonly dependencias: DependenciasDeCierres) {
    this.preparador = new PreparadorDelCierre(dependencias);
  }

  /**
   * Cierra el ciclo (§3.6): liquida el costo real contra lo provisional de las cosechas y las pérdidas, manda a
   * Inventarios lo que sube y lo que baja el costo de cada entrada de principal o coproducto (por su valor de referencia),
   * deja la fila de liquidación en el auxiliar para que el saldo quede en cero, guarda el cierre y anuncia `ciclo_cerrado`.
   * Una formación solo se cierra con pérdida total: su plantación pasa a `perdida` y el saldo va a deterioro del ciclo.
   * Todo en la misma transacción. Sin `costos.ver` el cierre sale sin montos.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CierreSinCuadrar si la fila de liquidación del auxiliar no es igual a lo que va a Inventarios.
   * @throws CierreDeFormacion, CicloNoAbierto, CicloSinCosecha, FechaDeCierreAnterior, MovimientoPosteriorAlCierre,
   *   FechaDeCierreCerrada, RentaPasaDeLaCosechaAlCerrar, ArticuloDeRentaSinResolver, MontoDelCierreSinPermiso y lo que responda Inventarios (mes cerrado…).
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; solicitud: SolicitudDeCierre; vista: VistaDeCierres },
  ): Promise<ResultadoDeCierreDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cerrar(operador, entrada));
  }

  private async cerrar(
    operador: Operador,
    entrada: { cicloId: string; solicitud: SolicitudDeCierre; vista: VistaDeCierres },
  ): Promise<ResultadoDeCierreDto> {
    const { consultas, consultasDeCiclos } = this.dependencias;
    const { cicloId, solicitud, vista } = entrada;
    const ciclo = await cicloExistente(this.dependencias.ciclos, cicloId);
    const anterior = await consultasDeCiclos.obtener(cicloId);
    await exigirManoDeObraCompleta(this.dependencias.manoDeObra, operador, cicloId);
    const { verCostos } = vista;
    const preparado = await this.preparador.preparar(operador, { ciclo, solicitud, verCostos, alCerrar: true });
    exigirProductosResueltos(preparado);
    const cierreId = Identificador.nuevo<'Cierre'>().valor;
    const metodo = await metodoDelCierre(this.dependencias.configuracion, { operador, ciclo });
    const { ajuste, desglose } = await this.liquidarEnInventarios(operador, { ciclo, cierreId, preparado });
    const idsDeAjustes = preparado.ajustesDeRenta.map(() => Identificador.nuevo<'AjusteDeRenta'>().valor);
    const guardado = { ciclo, cierreId, idsDeAjustes, preparado, ajuste, metodo, desglose };
    await guardarElCierre(this.dependencias, guardado);
    await perderLaPlantacion(this.dependencias, { ciclo, fecha: preparado.fecha });
    const cierre = await consultas.obtener(cierreId);
    await this.auditar(cicloId, { ciclo: anterior, cierre });
    await this.anunciar(operador, { ciclo, cierre, preparado, ajuste, idsDeAjustes, desglose });
    return { cierre: cierreParaVer(cierre, vista), avisos: preparado.avisos };
  }

  /** Marca el ciclo cerrado, pide a Inventarios el ajuste de cada entrada, comprueba que cuadre y lo desglosa por salida. */
  private async liquidarEnInventarios(
    operador: Operador,
    entrada: { ciclo: Ciclo; cierreId: string; preparado: CierrePreparado },
  ): Promise<{ ajuste: AjusteEnInventarios; desglose: DesgloseDelCierre }> {
    const { inventario } = this.dependencias;
    const { ciclo, cierreId, preparado } = entrada;
    const { fecha, liquidacion } = preparado;
    await this.marcarCerrado(ciclo, fecha);
    const ajuste = await ajustarEnInventarios(inventario, operador, { cierreId, fecha, ajustes: liquidacion.ajustes });
    exigirCuadre(preparado, ajuste, ciclo.instantanea().id.valor);
    return { ajuste, desglose: await desglosarElCierre(inventario, operador, { preparado, ajuste }) };
  }

  private auditar(registroId: string, anterior: unknown): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'cultivos.ciclos',
      registroId,
      accion: 'cerrar',
      anterior,
    });
  }

  /**
   * Se cierra antes de pedir el ajuste: lo que el ciclo se aplicó de su propia cosecha va a variación, como todo lo que
   * llega a un ciclo cerrado, y su auxiliar queda en cero.
   */
  private async marcarCerrado(ciclo: Ciclo, fecha: string): Promise<void> {
    ciclo.cerrar(fecha);
    await this.dependencias.ciclos.guardar(ciclo);
  }

  /** Primero los ajustes de la renta y después el cierre, que ya los cuenta en el costo del ciclo. */
  private async anunciar(
    operador: Operador,
    entrada: {
      ciclo: Ciclo;
      cierre: { id: string };
      preparado: CierrePreparado;
      ajuste: AjusteEnInventarios;
      idsDeAjustes: readonly string[];
      desglose: DesgloseDelCierre;
    },
  ): Promise<void> {
    const { renta, publicadorDeEventos } = this.dependencias;
    const ajustados = await ajustesDeRentaDelCierre(renta, operador, entrada);
    await publicadorDeEventos.publicar([...ajustados, new CicloCerrado(eventoDe(entrada.ciclo, entrada))]);
  }
}

/** Un ciclo no se cierra con labores de Planilla sin pagar (§10.3). */
async function exigirManoDeObraCompleta(planilla: ManoDeObraDePlanilla, operador: Operador, cicloId: string) {
  const pendientes = laboresSinPagar((await planilla.delCiclo(operador, cicloId)) ?? []);
  if (pendientes > 0) throw new FaltaLaManoDeObra(pendientes);
}

/** La propuesta muestra lo pendiente; cerrar sin resolverlo se rechaza, antes de escribir nada. */
function exigirProductosResueltos({ rentasPorResolver }: CierrePreparado): void {
  if (rentasPorResolver.length > 0) throw new ArticuloDeRentaSinResolver(rentasPorResolver);
}

function exigirCuadre(preparado: CierrePreparado, ajuste: AjusteEnInventarios, cicloId: string): void {
  exigirCuadreConElAuxiliar(
    {
      saldoCentavos: preparado.totales.saldoCentavos,
      mandadoAInventariosCentavos: ajuste.absorbidoCentavos + ajuste.aResultadosCentavos,
      deterioroCentavos: preparado.liquidacion.deterioroCentavos,
    },
    cicloId,
  );
}

function eventoDe(
  ciclo: Ciclo,
  entrada: {
    cierre: { id: string };
    preparado: CierrePreparado;
    ajuste: AjusteEnInventarios;
    desglose: DesgloseDelCierre;
  },
) {
  const { cierre, preparado, ajuste, desglose } = entrada;
  return {
    ...baseDeEventoDe(ciclo, preparado.fecha),
    ...desglose,
    ...politicasDe(ajuste),
    cierreId: cierre.id,
    diferenciaCentavos: preparado.liquidacion.diferenciaCentavos,
    ajustadoCentavos: ajuste.absorbidoCentavos + ajuste.aResultadosCentavos,
    absorbidoCentavos: ajuste.absorbidoCentavos,
    aResultadosCentavos: ajuste.aResultadosCentavos,
    deterioroCentavos: preparado.liquidacion.deterioroCentavos,
    documentosDeInventarioIds: [ajuste.documentoAdicionalId, ajuste.documentoDeRebajaId].filter(
      (id): id is string => id !== null,
    ),
  };
}

/** Las decisiones que Inventarios congeló al ajustar, y las obras que ya no admiten costo. */
function politicasDe({ ajusteDeLoSalido, ajusteDeLoProducido, obrasEnUso }: AjusteEnInventarios) {
  return { ajusteDeLoSalido, ajusteDeLoProducido, obrasEnUso };
}
