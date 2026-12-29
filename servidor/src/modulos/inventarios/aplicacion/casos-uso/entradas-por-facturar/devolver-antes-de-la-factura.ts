import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { planDeDevolucionPorFacturar, type SaldoDeEntrada } from '../../../dominio/devolucion-por-facturar.js';
import { DocumentoYaAnulado } from '../../../dominio/errores-de-kardex.js';
import { FaltaElPrecio } from '../../../dominio/errores-de-por-facturar.js';
import { DevolucionPorFacturarRegistrada } from '../../../dominio/eventos-por-facturar.js';
import type { DocumentoDto, VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeDevolucionPorFacturar } from '../../dto/entrada-por-facturar.dto.js';
import { comunes } from '../../kardex/eventos-del-kardex.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import { huellaDe, tomarEntrada, yaGuardado } from './apoyo.js';
import { RECURSO_DE_ENTRADAS_POR_FACTURAR, type DependenciasDeEntradasPorFacturar } from './dependencias.js';

export interface PedidoDeDevolucionPorFacturar {
  documentoId: string;
  solicitud: SolicitudDeDevolucionPorFacturar;
}

/** Lo que baja de lo por facturar es el costo de la entrada; lo que difiera de lo que salió va a costo de ventas. */
function eventoDe(
  operador: Operador,
  { documento, movimientos }: ResultadoDeRegistro,
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>,
) {
  const datos = { empresaId: operador.empresaId, documento, movimientos, articulos };
  const { renglones, ...encabezado } = comunes(datos);
  return new DevolucionPorFacturarRegistrada({
    ...encabezado,
    proveedorId: documento.proveedorId!,
    entradaId: documento.documentoRelacionadoId!,
    renglones: renglones.map((renglon, indice) => {
      const movimiento = movimientos[indice]!;
      const deuda = Number(movimiento.montoDeNota!);
      const residuo = renglon.costoCentavos + Number(movimiento.montoAResultados) - deuda;
      return { ...renglon, costoCentavos: deuda, residuoCentavos: residuo };
    }),
  });
}

export class DevolverAntesDeLaFactura {
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeEntradasPorFacturar) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * Devuelve al proveedor mercadería de una entrada que todavía no facturó (§6): sale de su bodega al costo de la
   * entrada y baja lo que está por facturar. Deja la auditoría `devolver` con la entrada como estaba.
   * @throws FaltaElPrecio, DevolucionMayorQueLoPorFacturar, DevolucionAntesDeLaEntrada, ExistenciaNegativa.
   * @throws DocumentoYaAnulado, MesCerrado, EntradaYaGuardadaConOtrosDatos, RecursoNoEncontrado.
   */
  async ejecutar(
    operador: Operador,
    pedido: PedidoDeDevolucionPorFacturar,
    vista: VistaDelKardex,
  ): Promise<DocumentoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const huella = huellaDe({ ...pedido.solicitud, ...{ documentoId: pedido.documentoId } });
      const previa = await yaGuardado(this.dependencias, pedido.solicitud.claveDeIdempotencia, huella);
      if (previa) return consultas.documento(previa);
      return consultas.documento(await this.devolver(operador, pedido, huella));
    });
    return documentoSegunLaVista(dto, vista);
  }

  private async devolver(operador: Operador, pedido: PedidoDeDevolucionPorFacturar, huella: string): Promise<string> {
    const entrada = await tomarEntrada(this.dependencias, pedido.documentoId);
    // La devolución es un documento con fecha propia: el mes que debe estar abierto es el suyo (lo revisa el registrador).
    if (entrada.estado === 'anulado') throw new DocumentoYaAnulado();
    const anterior = await this.dependencias.consultasPorFacturar.obtener(entrada.id);
    const { plan, articulos } = await this.planear(operador, entrada, { ...pedido.solicitud, huella });
    const registro = await new RegistradorDeDocumento(this.dependencias).registrar(operador, { plan, articulos });
    await this.dependencias.publicadorEventos.publicar([
      eventoDe(operador, registro, articulos),
      ...registro.eventosDeRecalculo,
    ]);
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_ENTRADAS_POR_FACTURAR,
      registroId: entrada.id,
      accion: 'devolver',
      anterior,
      motivo: plan.soporte!,
    });
    return registro.documento.id;
  }

  private async saldos(documentoId: string): Promise<Map<string, SaldoDeEntrada>> {
    const saldos = await this.dependencias.entradas.saldos(documentoId);
    if (saldos.length === 0)
      throw new FaltaElPrecio(
        'A esta entrada le falta el precio y no ha entrado a la bodega: anúlela y anote lo que se quedó.',
      );
    return new Map(saldos.map((saldo) => [saldo.movimientoId, saldo]));
  }

  private async planear(
    operador: Operador,
    entrada: DocumentoGuardado,
    solicitud: SolicitudDeDevolucionPorFacturar & { huella: string },
  ) {
    await this.dependencias.almacen.bloquear([...(await this.saldos(entrada.id)).values()].map((s) => s.articuloId));
    const saldos = await this.saldos(entrada.id);
    const devueltos = solicitud.renglones.map(({ movimientoDeEntradaId, cantidad, unidadId }) => {
      const saldo = saldos.get(movimientoDeEntradaId);
      if (!saldo) throw new RecursoNoEncontrado('El renglón de la entrada');
      return { saldo, pedido: { ...saldo, cantidad, unidadId, costoTotal: null } };
    });
    const resueltos = await this.resolutor.resolver(devueltos.map((d) => d.pedido));
    const plan = planDeDevolucionPorFacturar({
      ...solicitud,
      entrada: { id: entrada.id, fecha: entrada.fecha, bodegaId: entrada.bodegaId! },
      proveedorId: entrada.proveedorId,
      cuentaId: operador.cuentaId,
      hashDelContenido: solicitud.huella,
      renglones: resueltos.renglones.map((renglon, i) => ({ saldo: devueltos[i]!.saldo, renglon })),
    });
    return { plan, articulos: resueltos.articulos };
  }
}
