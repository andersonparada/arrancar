import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirCuadreConElAuxiliar } from '../../../dominio/cuadre-de-la-liquidacion.js';
import { ArticuloDeRentaSinResolver } from '../../../dominio/errores-de-ajuste-de-renta.js';
import { CicloCerrado } from '../../../dominio/eventos-de-cierres.js';
import type { ResultadoDeCierreDto, SolicitudDeCierre, VistaDeCierres } from '../../dto/cierre.dto.js';
import { cicloExistente } from '../ciclos/dependencias-de-ciclos.js';
import { ajustesDeRentaDelCierre } from './eventos-de-ajuste-de-renta.js';
import { ajustarEnInventarios, type AjusteEnInventarios } from './ajustar-en-inventarios.js';
import { baseDeEventoDe, cierreParaVer, type DependenciasDeCierres } from './dependencias-de-cierres.js';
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
    const { ciclos, consultas, consultasDeCiclos, auditoria, inventario } = this.dependencias;
    const { cicloId, solicitud, vista } = entrada;
    const ciclo = await cicloExistente(ciclos, cicloId);
    const anterior = await consultasDeCiclos.obtener(cicloId);
    const { verCostos } = vista;
    const preparado = await this.preparador.preparar(operador, { ciclo, solicitud, verCostos, alCerrar: true });
    exigirProductosResueltos(preparado);
    const cierreId = Identificador.nuevo<'Cierre'>().valor;
    const { fecha, liquidacion } = preparado;
    const ajuste = await ajustarEnInventarios(inventario, operador, { cierreId, fecha, ajustes: liquidacion.ajustes });
    exigirCuadre(preparado, ajuste, cicloId);
    const idsDeAjustes = preparado.ajustesDeRenta.map(() => Identificador.nuevo<'AjusteDeRenta'>().valor);
    const metodo = await metodoDelCierre(this.dependencias.configuracion, { operador, ciclo });
    await guardarElCierre(this.dependencias, { ciclo, cierreId, idsDeAjustes, preparado, ajuste, metodo });
    await perderLaPlantacion(this.dependencias, { ciclo, fecha });
    const cierre = await consultas.obtener(cierreId);
    const accion = { recurso: 'cultivos.ciclos', registroId: cicloId, accion: 'cerrar' } as const;
    await auditoria.registrar({ ...accion, anterior: { ciclo: anterior, cierre } });
    await this.anunciar(operador, { ciclo, cierre, preparado, ajuste, idsDeAjustes });
    return { cierre: cierreParaVer(cierre, vista), avisos: preparado.avisos };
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
    },
  ): Promise<void> {
    const { renta, publicadorDeEventos } = this.dependencias;
    const ajustados = await ajustesDeRentaDelCierre(renta, operador, entrada);
    await publicadorDeEventos.publicar([...ajustados, new CicloCerrado(eventoDe(entrada.ciclo, entrada))]);
  }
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
  entrada: { cierre: { id: string }; preparado: CierrePreparado; ajuste: AjusteEnInventarios },
) {
  const { cierre, preparado, ajuste } = entrada;
  return {
    ...baseDeEventoDe(ciclo, preparado.fecha),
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
