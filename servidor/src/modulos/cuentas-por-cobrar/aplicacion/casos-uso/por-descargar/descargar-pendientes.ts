import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Caja } from '../../../dominio/caja.js';
import { LineaNoPendiente, SinExistencia, SinExistenciaAlDescargar } from '../../../dominio/errores-de-descarga.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { DescargaDeVenta, type DescargaHecha } from '../../apoyo/ventas/descarga-de-venta.js';
import { auditarVencidos } from '../../apoyo/ventas/rastro-de-venta.js';
import type { LineaPorDescargar, PedidoDeLineaPorDescargar, ResultadoDeLineaDto } from '../../dto/por-descargar.dto.js';
import type { AutorizacionesDeCaja } from '../../puertos/puertos-de-autorizaciones.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { LecturasDeInventarios, OrdenesDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { PendientesDeDescarga } from '../../puertos/puertos-de-pendientes.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  pendientes: PendientesDeDescarga;
  cajas: RepositorioDeCajas;
  controles: ConfiguracionDeControles;
  autorizaciones: AutorizacionesDeCaja;
  ordenes: OrdenesDeInventarios;
  inventarios: LecturasDeInventarios;
}

interface Intento {
  operador: Operador;
  pedido: PedidoDeLineaPorDescargar;
  loteVencido: 'bloquear' | 'autorizar';
}

export class DescargarPendientes extends CasoDeUsoConFuncion<PedidoDeLineaPorDescargar[], ResultadoDeLineaDto[]> {
  readonly requisito = requiere('controlDeExistencias');

  private readonly descargas: DescargaDeVenta;

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
    this.descargas = new DescargaDeVenta(dependencias, new AutorizacionesDeVenta(dependencias.autorizaciones));
  }

  /**
   * Descarga de Inventarios lo que se vendió sin existencia, con la fecha de la venta (o de la entrega) y la línea como
   * origen. Cada línea va en su punto de guardado: la que falla dice por qué y las demás salen.
   * @throws FuncionNoDisponible con el control de existencias apagado.
   */
  protected async correr(operador: Operador, pedidos: PedidoDeLineaPorDescargar[]): Promise<ResultadoDeLineaDto[]> {
    const { controles, unidadDeTrabajo } = this.dependencias;
    const { loteVencido } = await controles.de(operador);
    const resultados: ResultadoDeLineaDto[] = [];
    for (const pedido of pedidos) {
      const { lineaId } = pedido;
      try {
        await unidadDeTrabajo.aislar(() => this.una({ operador, pedido, loteVencido }));
        resultados.push({ lineaId, descargada: true, codigo: null, mensaje: null });
      } catch (error) {
        if (!(error instanceof ErrorEsperado)) throw error;
        resultados.push({ lineaId, descargada: false, codigo: error.codigo, mensaje: error.message });
      }
    }
    return resultados;
  }

  private async una(intento: Intento): Promise<void> {
    const { pendientes, auditoria } = this.dependencias;
    const linea = await pendientes.bloquear(intento.pedido.lineaId);
    if (!linea) throw new LineaNoPendiente();
    const descarga = await this.sacar(linea, intento);
    await pendientes.marcarDescargada(linea.lineaId, { documentoId: descarga.documentoId!, costo: descarga.costo });
    await auditarVencidos(auditoria, linea.ventaId, descarga.vencidos);
  }

  private async sacar(linea: LineaPorDescargar, intento: Intento): Promise<DescargaHecha> {
    const { operador, pedido, loteVencido } = intento;
    const caja = await this.cajaDe(linea);
    const { articuloId, descripcion, cantidad } = linea;
    try {
      return await this.descargas.descargar({
        operador,
        origenId: linea.lineaId,
        caja,
        fecha: linea.fechaDeDescarga,
        lineas: [{ orden: 1, descarga: 'existencia', articuloId, loteId: pedido.loteId, cantidad, descripcion }],
        sinExistencia: 'bloquear',
        vencidos: {
          politica: loteVencido,
          autorizacionId: pedido.autorizacionDeLoteVencidoId,
          motivo: pedido.motivoDeLoteVencido,
          referencia: linea.lineaId,
        },
      });
    } catch (error) {
      if (error instanceof SinExistencia) throw new SinExistenciaAlDescargar(descripcion, linea.fechaDeDescarga);
      throw error;
    }
  }

  private async cajaDe({ cajaId }: LineaPorDescargar): Promise<Caja> {
    return (await this.dependencias.cajas.buscar(Identificador.desde<'Caja'>(cajaId)))!;
  }
}
