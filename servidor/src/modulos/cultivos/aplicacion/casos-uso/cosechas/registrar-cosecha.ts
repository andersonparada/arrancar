import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { Cosecha } from '../../../dominio/cosecha.js';
import { deDiezmilesimas } from '../../../dominio/dosis.js';
import { CosechaRegistrada } from '../../../dominio/eventos-de-cosechas.js';
import type { AvisoDeCosecha, CosechaDto, SolicitudDeCosecha, VistaDeCosechas } from '../../dto/cosecha.dto.js';
import { datosDeCosecha } from './armar-cosecha.js';
import { CosteadorDeCosecha, type CosechaCosteada } from './costear-cosecha.js';
import { datosDeEventoDeCosecha, filaDeCosecha, tiposDeInventarioDe } from './datos-de-cosecha-para-otros.js';
import { conLaConfiguracionDelCiclo } from './configuracion-fija-del-ciclo.js';
import { cicloParaCosechar, type DependenciasDeCosechas } from './dependencias-de-cosechas.js';
import { decidirTrasElCierre, exigirEnlaceDeOtrosIngresos } from './tras-el-cierre.js';
import { PreparadorDeCosecha, type CosechaPreparada } from './preparar-cosecha.js';
import type { ParametrosDeCosecha } from '../../puertos/cosechas.js';
import { cosechaParaVer } from './recortar-cosecha.js';
import { avisosDeCosteo } from './avisos-de-costeo.js';

/** Clave del correlativo de las cosechas por empresa y año. */
const CLAVE_DE_CORRELATIVO = 'cultivos.cosechas';

interface Pedido {
  operador: Operador;
  ciclo: Ciclo;
  solicitud: SolicitudDeCosecha;
  preparada: CosechaPreparada;
  costeada: CosechaCosteada;
  recibidaTrasCierre: boolean;
}

export class RegistrarCosecha {
  private readonly preparador: PreparadorDeCosecha;
  private readonly costeador: CosteadorDeCosecha;

  constructor(private readonly dependencias: DependenciasDeCosechas) {
    this.preparador = new PreparadorDeCosecha({
      referencias: dependencias.referencias,
      fechaDeInicio: dependencias.fechaDeInicio,
    });
    this.costeador = new CosteadorDeCosecha({ costos: dependencias.costos });
  }

  /**
   * Costea la cosecha (provisional al ciclo y repartido por valor relativo; a valor de referencia en una formación),
   * pide a Inventarios la entrada de producción con su lote del ciclo, guarda la cosecha, resta su costo del auxiliar del
   * ciclo y anuncia la cosecha. Un ciclo planificado pasa a «en curso». La primera cosecha copia en el ciclo la
   * configuración de lo que llega aparte y de la producción esperada (CU-7f). Con el ciclo cerrado solo entran
   * subproductos, a costo cero o como otros ingresos, si la empresa lo eligió.
   * @throws RecursoNoEncontrado si el ciclo o la bodega no existen o el operador no los ve.
   * @throws CosechaDeCicloCerrado si el ciclo está cerrado o anulado; SubproductoDeCicloCerrado si está cerrado, solo
   * se cosechan subproductos y la empresa no los recibe después del cierre.
   * @throws CosechaAnteriorAlCierre, SubproductoFueraDeVentana o SubproductoImportanteTrasCierre si el subproducto del
   * ciclo cerrado no cumple lo que la empresa eligió.
   * @throws CoproductoSinPrincipalRechazado o SubproductoSoloRechazado si la empresa no acepta lo que llega aparte.
   * @throws FechaDeCosechaInvalida, ProductoNoEsDelCultivo, CosechaInvalida… si algo no cumple las reglas.
   * @throws MesCerrado… los que responde Inventarios; nada queda a medias.
   */
  ejecutar(
    operador: Operador,
    entrada: { solicitud: SolicitudDeCosecha; vista: VistaDeCosechas },
  ): Promise<CosechaDto> {
    const { unidadDeTrabajo, ciclos, reloj, consultas, configuracion } = this.dependencias;
    const { solicitud, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloParaCosechar(ciclos, solicitud.cicloId);
      const hoy = await reloj.hoy(operador);
      const vigentes = await configuracion.obtener(operador);
      const { bloquearPorCarencia } = vigentes;
      const preparada = await this.preparador.preparar({ operador, ciclo, solicitud, hoy, bloquearPorCarencia });
      ciclo.exigirHechoAnteriorAlOcupanteNuevo(solicitud.fecha);
      const costeo = await this.costear({ operador, ciclo, solicitud, preparada, hoy, vigentes });
      const { costeada, fijada } = costeo;
      const cosecha = await this.meterALaBodega({ operador, ciclo, solicitud, preparada, ...costeo });
      await this.guardar(operador, { ciclo, cosecha, fijada });
      const dto = await consultas.obtener(cosecha.id.valor);
      return cosechaParaVer({ ...dto, avisos: this.avisos(preparada, costeada, vista) }, vista);
    });
  }

  /** Decide cómo entra la cosecha (ciclo abierto o cerrado), fija la configuración en el ciclo y la costea. */
  private async costear(entrada: {
    operador: Operador;
    ciclo: Ciclo;
    solicitud: SolicitudDeCosecha;
    preparada: CosechaPreparada;
    hoy: string;
    vigentes: ParametrosDeCosecha;
  }): Promise<{ costeada: CosechaCosteada; fijada: boolean; recibidaTrasCierre: boolean }> {
    const { operador, ciclo, solicitud, preparada, hoy, vigentes } = entrada;
    const papeles = preparada.productos.map((producto) => producto.papel);
    const { fecha } = solicitud;
    const trasCierre = decidirTrasElCierre({
      ...{ ciclo, papeles, hoy, fecha },
      parametros: vigentes,
    });
    await exigirEnlaceDeOtrosIngresos(this.dependencias.enlaces, operador, trasCierre);
    const { parametros, fijada } = conLaConfiguracionDelCiclo(ciclo, vigentes);
    const costeada = await this.costeador.costear({ operador, ciclo, fecha, preparada, parametros, trasCierre });
    return { costeada, fijada, recibidaTrasCierre: trasCierre !== null };
  }

  private async meterALaBodega(pedido: Pedido): Promise<Cosecha> {
    const { operador, ciclo, solicitud } = pedido;
    const { inventario, correlativos } = this.dependencias;
    const id = Identificador.nuevo<'Cosecha'>();
    const numero = await correlativos.siguiente(CLAVE_DE_CORRELATIVO, solicitud.fecha);
    const { fecha, bodegaId } = solicitud;
    const renglones = solicitud.renglones.map((_, i) => ({
      articuloId: pedido.preparada.productos[i]!.articuloId,
      cantidad: deDiezmilesimas(pedido.preparada.medidas[i]!.neta),
      costoCentavos: pedido.costeada.costosCentavos[i]!,
      codigoDeLote: ciclo.instantanea().codigo,
    }));
    const entrada = await inventario.meter(operador, { cosechaId: id.valor, bodegaId, fecha, renglones });
    return Cosecha.registrar(
      { id, empresaId: Identificador.desde(operador.empresaId), ...numero },
      datosDeCosecha({ ...pedido, entrada }),
    );
  }

  /** Guarda la cosecha, su fila del auxiliar (si entra al costo), el ciclo en curso y el evento. */
  private async guardar(
    operador: Operador,
    { ciclo, cosecha, fijada }: { ciclo: Ciclo; cosecha: Cosecha; fijada: boolean },
  ): Promise<void> {
    const { repositorio, auxiliar, ciclos, publicadorDeEventos, referencias } = this.dependencias;
    const { fecha, valuacion } = cosecha.instantanea();
    await repositorio.agregar(cosecha);
    const montoCentavos = cosecha.costoTotalCentavos;
    if (valuacion === 'costo' && montoCentavos > 0)
      await auxiliar.agregar(filaDeCosecha(cosecha, { fecha, montoCentavos: -montoCentavos, esReversa: false }));
    const productos = await referencias.productosDelCultivo(ciclo.instantanea().cultivoId);
    const tiposDeInventario = tiposDeInventarioDe(productos);
    const datos = datosDeEventoDeCosecha({ empresaId: operador.empresaId, ciclo, cosecha, fecha, tiposDeInventario });
    await publicadorDeEventos.publicar([new CosechaRegistrada(datos)]);
    if (ciclo.ponerEnCurso() || fijada) await ciclos.guardar(ciclo);
  }

  private avisos(preparada: CosechaPreparada, costeada: CosechaCosteada, vista: VistaDeCosechas): AvisoDeCosecha[] {
    const avisos: AvisoDeCosecha[] = [];
    if (preparada.avisoDeCarencia)
      avisos.push({
        codigo: 'carencia',
        mensaje: `Se cosechó antes de que pasara la carencia de un insumo aplicado (hasta el ${preparada.carenciaHasta}).`,
      });
    return [...avisos, ...avisosDeCosteo(costeada, vista)];
  }
}
