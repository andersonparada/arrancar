import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Aplicacion } from '../../../dominio/aplicacion.js';
import { avisosDeAplicacion } from '../../../dominio/avisos-de-aplicacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { InsumosAplicados } from '../../../dominio/eventos.js';
import type { AplicacionDto, SolicitudDeAplicacion, VistaDeAplicaciones } from '../../dto/aplicacion.dto.js';
import { datosDeAplicacion } from './armar-aplicacion.js';
import { datosDeEventoDeInsumos, filaDeInsumos, tiposDeInventarioDe } from './datos-de-aplicacion-para-otros.js';
import { cicloAbiertoParaAplicar, type DependenciasDeAplicaciones } from './dependencias-de-aplicaciones.js';
import { PreparadorDeAplicacion, type AplicacionPreparada } from './preparar-aplicacion.js';
import { RegistradorDeRecalculos } from './registrador-de-recalculos.js';
import { aplicacionParaVer } from './recortar-aplicacion.js';

/** Clave del correlativo de las aplicaciones por empresa y año. */
const CLAVE_DE_CORRELATIVO = 'cultivos.aplicaciones';

interface Pedido {
  operador: Operador;
  ciclo: Ciclo;
  solicitud: SolicitudDeAplicacion;
  preparada: AplicacionPreparada;
}

export class RegistrarAplicacion {
  private readonly preparador: PreparadorDeAplicacion;
  private readonly registrador: RegistradorDeRecalculos;

  constructor(private readonly dependencias: DependenciasDeAplicaciones) {
    this.preparador = new PreparadorDeAplicacion({
      referencias: dependencias.referencias,
      fechaDeInicio: dependencias.fechaDeInicio,
    });
    this.registrador = new RegistradorDeRecalculos(dependencias);
  }

  /**
   * Pide a Inventarios la salida de los insumos de la bodega (con la RLS del usuario: si no ve la bodega, no existe),
   * guarda la aplicación con su costo, la dosis por hectárea y la carencia, carga el costo en el auxiliar del ciclo y
   * anuncia los insumos aplicados. Un ciclo planificado pasa a «en curso».
   * @throws RecursoNoEncontrado si el ciclo, la labor, el rubro, la bodega o un insumo no existen o el operador no los ve.
   * @throws AplicacionDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws FechaDeAplicacionInvalida, RubroDeAplicacionRequerido o AplicacionInvalida si algo no cumple las reglas.
   * @throws ExistenciaNegativa, MesCerrado… los que responde Inventarios; nada queda a medias.
   */
  ejecutar(
    operador: Operador,
    entrada: { solicitud: SolicitudDeAplicacion; vista: VistaDeAplicaciones },
  ): Promise<AplicacionDto> {
    const { unidadDeTrabajo, ciclos, reloj, consultas } = this.dependencias;
    const { solicitud, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloAbiertoParaAplicar(ciclos, solicitud.cicloId);
      ciclo.exigirHechoAnteriorAlOcupanteNuevo(solicitud.fecha);
      const hoy = await reloj.hoy(operador);
      const preparada = await this.preparador.preparar({ operador, ciclo, solicitud, hoy });
      const aplicacion = await this.sacarDeLaBodega({ operador, ciclo, solicitud, preparada });
      await this.guardar(operador, { ciclo, aplicacion, preparada });
      await this.registrarLoQueCambio(operador, aplicacion);
      const dto = await consultas.obtener(aplicacion.id.valor);
      return aplicacionParaVer({ ...dto, avisos: this.avisos(aplicacion, preparada) }, vista);
    });
  }

  /** Una salida con fecha anterior puede nacer ya con su costo cambiado o con la parte de un flete (CU-CT-c §7.2). */
  private async registrarLoQueCambio(operador: Operador, aplicacion: Aplicacion): Promise<void> {
    const movimientos = aplicacion.instantanea().renglones.map((renglon) => renglon.movimientoId);
    await this.registrador.registrar(operador, { movimientos, documentos: [], eventoId: null });
  }

  private async sacarDeLaBodega(pedido: Pedido): Promise<Aplicacion> {
    const { operador, solicitud } = pedido;
    const { inventario, correlativos } = this.dependencias;
    const id = Identificador.nuevo<'Aplicacion'>();
    const numero = await correlativos.siguiente(CLAVE_DE_CORRELATIVO, solicitud.fecha);
    const { fecha, bodegaId, renglones } = solicitud;
    const salida = await inventario.sacar(operador, { aplicacionId: id.valor, bodegaId, fecha, renglones });
    return Aplicacion.registrar(
      { id, empresaId: Identificador.desde(operador.empresaId), ...numero },
      datosDeAplicacion({ ...pedido, salida }),
    );
  }

  /** Guarda la aplicación, su fila del auxiliar, el ciclo en curso y el evento. */
  private async guardar(
    operador: Operador,
    { ciclo, aplicacion, preparada }: { ciclo: Ciclo; aplicacion: Aplicacion; preparada: AplicacionPreparada },
  ): Promise<void> {
    const { repositorio, auxiliar, ciclos, publicadorDeEventos } = this.dependencias;
    const { fecha } = aplicacion.instantanea();
    await repositorio.agregar(aplicacion);
    const montoCentavos = aplicacion.costoTotalCentavos;
    if (montoCentavos > 0)
      await auxiliar.agregar(filaDeInsumos(aplicacion, { fecha, montoCentavos, esReversa: false }));
    const tiposDeInventario = tiposDeInventarioDe(preparada.insumos);
    const datos = datosDeEventoDeInsumos({
      empresaId: operador.empresaId,
      ciclo,
      aplicacion,
      fecha,
      tiposDeInventario,
    });
    await publicadorDeEventos.publicar([new InsumosAplicados(datos)]);
    if (ciclo.ponerEnCurso()) await ciclos.guardar(ciclo);
  }

  private avisos(aplicacion: Aplicacion, preparada: AplicacionPreparada) {
    const { carenciaHasta, renglones } = aplicacion.instantanea();
    return avisosDeAplicacion({
      carenciaHasta,
      insumos: renglones.map((renglon) => ({
        nombre: preparada.insumos.get(renglon.articuloId)?.nombre ?? '',
        dosisPorHectarea: renglon.dosisPorHectarea,
        dosisRecomendada: preparada.insumos.get(renglon.articuloId)?.dosisRecomendada ?? null,
      })),
    });
  }
}
