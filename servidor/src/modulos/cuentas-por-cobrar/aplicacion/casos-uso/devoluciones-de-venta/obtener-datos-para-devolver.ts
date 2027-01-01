import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { aTexto, type LineaVendida } from '../../../dominio/devolucion-de-venta.js';
import { plazoVencido, type PosiblesDestinos } from '../../../dominio/dinero-de-una-devolucion.js';
import { exigirDeudaSinPerdones, exigirDevolvible, type LoCobrado } from '../../../dominio/venta-por-devolver.js';
import { ventaConCertificador } from '../../apoyo/devoluciones-de-venta/certificada/camino.js';
import {
  devolverConCertificadorDe,
  notaPorCompletarDe,
} from '../../apoyo/devoluciones-de-venta/certificada/datos-del-certificador.js';
import type { DependenciasDeDevolverConCertificador } from '../../apoyo/devoluciones-de-venta/certificada/dependencias.js';
import { deudaSinLaNota, type NotaRegistrada } from '../../apoyo/devoluciones-de-venta/deuda-sin-la-nota.js';
import { loCobradoDeLaVenta } from '../../apoyo/devoluciones-de-venta/lo-cobrado.js';
import { comoSeEntrega, type DependenciasDeLaEntrega } from '../../apoyo/devoluciones-de-venta/como-se-entrega.js';
import { destinosPosibles, pagadaConCheque } from '../../apoyo/devoluciones-de-venta/reparto-del-dinero.js';
import type { DatosParaDevolverDto, DevolverConCertificadorDto } from '../../dto/devolucion-de-venta.dto.js';
import { ingredientesSinRepetir } from '../../apoyo/por-descargar/ingredientes-sin-repetir.js';
import type { OrdenesDeProduccion } from '../../puertos/puertos-de-produccion.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { regularizacionDe } from '../../apoyo/devoluciones-de-venta/regularizacion.js';

/** De la unidad base de la salida a la unidad vendida, por la proporción entre lo que salió y lo vendido. */
function salidasEnUnidadVendida(linea: LineaVendida): DatosParaDevolverDto['lineas'][number]['salidas'] {
  const salido = linea.salidas.reduce((suma, salida) => suma + salida.cantidad, 0);
  return linea.salidas.map((salida) => ({
    movimientoDeSalidaId: salida.movimientoId,
    lote: salida.loteCodigo,
    porDevolver: aTexto(Math.round(((salida.cantidad - salida.devuelta) * linea.cantidad) / salido)),
  }));
}

const lineaDto = (linea: LineaVendida): DatosParaDevolverDto['lineas'][number] => ({
  lineaId: linea.lineaId,
  lineaDeComboId: linea.lineaDeComboId,
  descripcion: linea.descripcion,
  tipo: linea.tipo,
  vendida: aTexto(linea.cantidad),
  devuelta: aTexto(linea.devueltaCantidad),
  porDevolver: aTexto(linea.cantidad - linea.devueltaCantidad),
  total: deCentavos(linea.totalCentavos),
  devuelto: deCentavos(linea.devueltaCentavos),
  porDescargar: linea.estadoDeDescarga === 'pendiente',
  // De lo hecho al momento salen ingredientes: regresan en proporción, sin elegir lotes.
  salidas: linea.descarga === 'receta' ? [] : salidasEnUnidadVendida(linea),
  seHaceAlVender: linea.descarga === 'receta' && linea.estadoDeDescarga === 'hecha',
});

const listaDe = ({ entregar, aFavor }: PosiblesDestinos): DatosParaDevolverDto['destinosPosibles'] => [
  ...(entregar ? (['entregar'] as const) : []),
  ...(aFavor ? (['a_favor'] as const) : []),
];

const encabezadoDe = (venta: VentaPorDevolver) => ({
  ventaId: venta.id,
  clase: venta.clase,
  numeroImpreso: venta.numeroImpreso,
  fecha: venta.fecha,
  nombreDelCliente: venta.nombreDelCliente,
  total: deCentavos(venta.totalCentavos),
});

const limitesDelDinero = ({
  saldoCentavos,
  cobrado,
  soloAFavor,
}: {
  saldoCentavos: number;
  cobrado: LoCobrado;
  soloAFavor: number;
}) => ({
  soloAFavor: deCentavos(soloAFavor),
  deudaDeLaVenta: deCentavos(saldoCentavos),
  retenido: deCentavos(cobrado.retenidoCentavos),
  maximoPorDevolver: deCentavos(saldoCentavos + cobrado.disponibleCentavos),
});

type Dependencias = DependenciasDeLaEntrega &
  DependenciasDeDevolverConCertificador & { produccion: Pick<OrdenesDeProduccion, 'ingredientesDe'> };

export class ObtenerDatosParaDevolver extends CasoDeUsoConFuncion<
  string,
  DatosParaDevolverDto,
  AsignacionesDelUsuario
> {
  readonly requisito = exento('Solo lee lo que la pantalla de devolución necesita');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /** @throws RecursoNoEncontrado, VentaNoSeDevuelve o DevolucionDeVentaInvalida. */
  protected async correr(
    operador: Operador,
    ventaId: string,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<DatosParaDevolverDto> {
    const { devolucionesDeVenta, ventas } = this.dependencias;
    const venta = await devolucionesDeVenta.leerVenta(ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const certificada = await ventaConCertificador(this.dependencias, operador, ventaId);
    exigirDevolvible(venta, await regularizacionDe(ventas, ventaId), certificada !== null);
    const nota = certificada ? await notaPorCompletarDe(this.dependencias, venta.id) : null;
    const datos = await this.datosDe(operador, venta, nota);
    if (!certificada) return datos;
    const conNota = { operador, venta, certificada, asignaciones };
    return this.conElCertificador(datos, await devolverConCertificadorDe(this.dependencias, conNota));
  }

  /** Sin cliente y sin nota se puede escoger una ficha para el saldo: dejarlo a favor es posible. */
  private async conElCertificador(
    datos: DatosParaDevolverDto,
    certificador: DevolverConCertificadorDto,
  ): Promise<DatosParaDevolverDto> {
    const { camino, sinCliente } = certificador;
    const aOtroNombre = camino === 'extemporanea' && sinCliente;
    if (!aOtroNombre || !(await this.dependencias.paraVender.funciones())?.cartera) return { ...datos, certificador };
    const destinosPosibles = [...new Set([...datos.destinosPosibles, 'a_favor' as const])];
    return { ...datos, certificador, destinosPosibles };
  }

  private async datosDe(
    operador: Operador,
    venta: VentaPorDevolver,
    nota: NotaRegistrada | null,
  ): Promise<DatosParaDevolverDto> {
    const lineas = await this.dependencias.devolucionesDeVenta.lineasVendidas(venta.id);
    const { conCheque, posibles, pagos, limites } = await this.dineroDe(venta, nota);
    return {
      ...encabezadoDe(venta),
      ...limites,
      lineas: await this.conIngredientes(operador, lineas.map(lineaDto)),
      destinosPosibles: listaDe(posibles),
      pagadaConCheque: conCheque,
      ...(await this.limitesDe(operador, venta)),
      entrega: await comoSeEntrega(this.dependencias, { operador, venta, pagos }),
    };
  }

  private async conIngredientes(operador: Operador, lineas: DatosParaDevolverDto['lineas']) {
    const alMomento = lineas.filter((linea) => linea.seHaceAlVender).map((linea) => linea.lineaId);
    const porLinea = await this.dependencias.produccion.ingredientesDe(operador, alMomento);
    return lineas.map((linea) =>
      linea.seHaceAlVender
        ? { ...linea, ingredientes: ingredientesSinRepetir(porLinea.get(linea.lineaId) ?? []) }
        : linea,
    );
  }

  /** A dónde puede ir el dinero y cuánto se puede devolver. @throws VentaNoSeDevuelve */
  private async dineroDe(venta: VentaPorDevolver, nota: NotaRegistrada | null) {
    const { devolucionesDeVenta, ventas, paraVender } = this.dependencias;
    const pagos = await ventas.pagosPorAnular(venta.id);
    const conCartera = (await paraVender.funciones())?.cartera ?? false;
    const { bajas, deuda, saldoCentavos } = await this.deudaPorCuadrar(venta, nota);
    const cobrado = await loCobradoDeLaVenta(devolucionesDeVenta, { venta, deuda, pagos });
    const conCheque = pagadaConCheque(pagos, bajas);
    const soloAFavor = Math.min(await this.marcadoDe(venta), cobrado.disponibleCentavos);
    const posibles = destinosPosibles({ venta, conCheque, conCartera }, false);
    const limites = limitesDelDinero({ saldoCentavos, cobrado, soloAFavor });
    // Sin nada de dinero real no hay qué entregar.
    const todoMarcado = soloAFavor > 0 && soloAFavor === cobrado.disponibleCentavos;
    return { pagos, conCheque, limites, posibles: todoMarcado ? { ...posibles, entregar: false } : posibles };
  }

  private async deudaPorCuadrar(venta: VentaPorDevolver, nota: NotaRegistrada | null) {
    const { devolucionesDeVenta } = this.dependencias;
    const bajas = venta.cargoId ? await devolucionesDeVenta.bajasDeLaDeuda(venta.cargoId) : null;
    if (bajas) exigirDeudaSinPerdones(bajas);
    const actual = await this.deudaDe(venta);
    const deuda = bajas && deudaSinLaNota(actual, bajas, nota);
    return { bajas, deuda, saldoCentavos: deuda?.saldoCentavos ?? actual };
  }

  private marcadoDe({ id, cargoId }: VentaPorDevolver): Promise<number> {
    return cargoId ? this.dependencias.saldoMarcado.marcadoDeLaVenta(id) : Promise.resolve(0);
  }

  private async limitesDe(operador: Operador, { fecha }: VentaPorDevolver) {
    const { controles, reloj } = this.dependencias;
    const { diasParaAceptarDevoluciones, montoDeDevolucionSinAutorizacion } = await controles.de(operador);
    const plazo = {
      diasParaAceptar: diasParaAceptarDevoluciones,
      fechaDeLaVenta: fecha,
      hoy: await reloj.hoy(operador),
    };
    return {
      plazoVencido: plazoVencido({ ...plazo, acumuladoCentavos: 0, umbralCentavos: 0, otroMedio: false }),
      montoSinAutorizacion: deCentavos(aCentavos(montoDeDevolucionSinAutorizacion)),
    };
  }

  private async deudaDe({ cargoId }: VentaPorDevolver): Promise<number> {
    if (!cargoId) return 0;
    return (await this.dependencias.consultasDeDocumentos.buscar(cargoId))?.saldoCentavos ?? 0;
  }
}
