import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrigenDeOrdenDeInventarios } from '../../../../core/contratos/inventarios.contratos.js';
import {
  AVISO_DE_FALTA_EL_PRECIO,
  numeroDeValeNormalizado,
  planDeEntradaPorFacturar,
} from '../../../dominio/entrada-por-facturar.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { ElementoInactivo } from '../../../dominio/errores-de-kardex.js';
import { PreciosSinPermiso, ValeRepetido } from './errores.js';
import { exigirQueAdmitaEntradas } from '../../../dominio/lleva-existencia.js';
import { exigirRenglones, type PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { EntradaPorFacturarDto, SolicitudDeEntradaPorFacturar } from '../../dto/entrada-por-facturar.dto.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import { loteDelRenglon } from '../../kardex/lote-nuevo.js';
import { ResolutorDeRenglones, type RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';
import type { RenglonSinPrecio } from '../../puertos/entradas-por-facturar.js';
import { entradaSegunLaVista, huellaDe, yaGuardado } from './apoyo.js';
import { cargarALaBodega } from './cargar-a-la-bodega.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';
import { EstimadorDeRenglones, type LineaEstimada } from './estimador-de-renglones.js';

interface EntradaEstimada {
  solicitud: SolicitudDeEntradaPorFacturar;
  resueltos: RenglonesResueltos;
  lineas: LineaEstimada[];
  plan: PlanDeDocumento;
  aviso: string | null;
}

/** Lo escrito de una línea; sin precio escrito queda como «con IVA», que es como viene un vale. */
function precioEscrito(precio: LineaEstimada['precio']) {
  if (!precio) return { montoEscrito: null, precioConIva: true, combustibleId: null, galones: null };
  const { combustibleId = null, galones = null } = precio.combustible ?? {};
  return { montoEscrito: aCentavosEnteros(precio.monto), precioConIva: precio.precioConIva, combustibleId, galones };
}

const sinPrecioDe = ({ renglon, precio }: LineaEstimada, indice: number): RenglonSinPrecio => ({
  orden: indice + 1,
  exento: precio?.exento ?? false,
  lineaDeOrigenId: renglon.lineaDeOrigenId ?? null,
  articuloId: renglon.articuloId,
  loteId: renglon.loteId,
  cantidad: renglon.cantidad,
  cantidadEscrita: renglon.cantidadEscrita!,
  unidadEscritaId: renglon.unidadEscritaId!,
  ...precioEscrito(precio),
});

export class RegistrarEntradaPorFacturar {
  private readonly resolutor: ResolutorDeRenglones;
  private readonly estimador: EstimadorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
    this.estimador = new EstimadorDeRenglones(dependencias);
  }

  /**
   * «Me llegó» (§6): anota mercadería de un proveedor antes de su factura. Con precio en todas las líneas entra a la
   * bodega al costo estimado según el régimen; si a alguna le falta, queda anotada sin moverse. Repetir la misma
   * solicitud devuelve la misma entrada.
   * @throws PreciosSinPermiso, ValeRepetido, EntradaYaGuardadaConOtrosDatos, ElementoInactivo, RecursoNoEncontrado.
   * @throws DocumentoInvalido, MesCerrado, BodegaEnConteo, ExistenciaNegativa y lo demás del kardex.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeEntradaPorFacturar,
    vista: VistaDelKardex,
  ): Promise<EntradaPorFacturarDto> {
    if (!vista.verCostos && solicitud.renglones.some((r) => r.precio)) throw new PreciosSinPermiso();
    const dto = await this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anotar(operador, solicitud));
    return entradaSegunLaVista(dto, vista);
  }

  /**
   * Lo mismo, ordenado por otro módulo dentro de su transacción: el precio viene de su documento (quien recibe no lo
   * escribe ni lo ve) y la entrada recuerda de dónde salió, así que se anula desde allí.
   */
  ejecutarPorOrden(
    operador: Operador,
    solicitud: SolicitudDeEntradaPorFacturar,
    origen: OrigenDeOrdenDeInventarios,
  ): Promise<EntradaPorFacturarDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anotar(operador, solicitud, origen));
  }

  private async anotar(
    operador: Operador,
    solicitud: SolicitudDeEntradaPorFacturar,
    origen?: OrigenDeOrdenDeInventarios,
  ): Promise<EntradaPorFacturarDto> {
    const huella = huellaDe(solicitud);
    const previa = await yaGuardado(this.dependencias, solicitud.claveDeIdempotencia, huella);
    if (previa) return this.dependencias.consultasPorFacturar.obtener(previa);
    const entrada = await this.preparar(operador, solicitud, huella);
    if (origen)
      entrada.plan = { ...entrada.plan, moduloDeOrigen: origen.modulo, documentoDeOrigenId: origen.documentoId };
    const faltaElPrecio = entrada.lineas.some((linea) => !linea.estimacion);
    const id = faltaElPrecio ? await this.guardarSinPrecio(operador, entrada) : await this.cargar(operador, entrada);
    const dto = await this.dependencias.consultasPorFacturar.obtener(id);
    const delPrecio = faltaElPrecio ? AVISO_DE_FALTA_EL_PRECIO : entrada.aviso;
    return { ...dto, avisos: [...entrada.plan.avisos, ...(delPrecio ? [delPrecio] : [])] };
  }

  private async preparar(
    operador: Operador,
    solicitud: SolicitudDeEntradaPorFacturar,
    hashDelContenido: string,
  ): Promise<EntradaEstimada> {
    const numeroDeVale = numeroDeValeNormalizado(solicitud.numeroDeVale);
    await this.exigirProveedorYVale(solicitud.proveedorId, numeroDeVale);
    await this.dependencias.almacen.bloquear(solicitud.renglones.map((r) => r.articuloId));
    const pedidos = await this.pedidos(operador, solicitud);
    const resueltos = await this.resolutor.resolver(pedidos);
    const porEstimar = resueltos.renglones.map((renglon, i) => ({ renglon, precio: solicitud.renglones[i]!.precio }));
    const { lineas, aviso } = await this.estimador.estimar(operador, { ...solicitud, lineas: porEstimar });
    const plan = planDeEntradaPorFacturar({
      ...solicitud,
      numeroDeVale,
      hashDelContenido,
      cuentaId: operador.cuentaId,
      renglones: lineas.map((linea) => linea.renglon),
    });
    return { solicitud, resueltos, lineas, plan, aviso };
  }

  /** Crea los lotes que se escribieron en la etiqueta y deja cada renglón con su lote y su monto. */
  private async pedidos(operador: Operador, { renglones }: SolicitudDeEntradaPorFacturar) {
    const pedidos = [];
    for (const renglon of renglones) {
      const loteId = await loteDelRenglon(this.dependencias, operador, renglon);
      const { lineaDeOrigenId = null } = renglon;
      pedidos.push({ ...renglon, loteId, lineaDeOrigenId, costoTotal: renglon.precio?.monto ?? null });
    }
    return pedidos;
  }

  private async exigirProveedorYVale(proveedorId: string, numeroDeVale: string | null): Promise<void> {
    const proveedor = await this.dependencias.proveedores.buscar(proveedorId);
    if (!proveedor) throw new RecursoNoEncontrado('El proveedor');
    if (!proveedor.activo) throw new ElementoInactivo(`El proveedor ${proveedor.nombre}`);
    if (numeroDeVale && (await this.dependencias.entradas.existeVale(proveedorId, numeroDeVale)))
      throw new ValeRepetido();
  }

  private cargar(operador: Operador, { plan, resueltos, lineas }: EntradaEstimada): Promise<string> {
    return cargarALaBodega(this.dependencias, operador, { plan, articulos: resueltos.articulos, lineas });
  }

  private async guardarSinPrecio(operador: Operador, entrada: EntradaEstimada): Promise<string> {
    const { plan, resueltos, lineas } = entrada;
    exigirRenglones(plan.renglones);
    exigirQueAdmitaEntradas(plan.clase, plan.renglones, resueltos.articulos);
    const registrador = new RegistradorDeDocumento(this.dependencias);
    const documento = await registrador.anotar(operador, { ...plan, renglones: [] });
    await this.dependencias.entradas.agregarRenglonesSinPrecio(documento.id, lineas.map(sinPrecioDe));
    return documento.id;
  }
}
