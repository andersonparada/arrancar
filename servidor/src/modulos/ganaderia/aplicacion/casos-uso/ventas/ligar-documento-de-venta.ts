import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DocumentoDeVentaYaLigado, VentaSinDocumentoLigado } from '../../../dominio/errores-de-salidas.js';
import { VentaDeGanadoLigada } from '../../../dominio/eventos-de-salidas.js';
import type { FichaDeVentaDto, SolicitudDeLigaDeVenta } from '../../dto/venta.dto.js';
import { ventaExistente, type DependenciasDeVentas } from './dependencias-de-ventas.js';
import { publicarVenta } from './eventos-de-ventas.js';
import { fichaDeVenta, fichaDeVentaParaElOperador } from './fichas-de-ventas.js';

interface Liga {
  ventaId: string;
  solicitud: SolicitudDeLigaDeVenta;
}

export class LigarDocumentoDeVenta {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Liga la venta de ganado con su documento: la factura del Libro de ventas (por su número de autorización FEL) o la
   * venta de Ventas y cobros (por su número y su fecha). El documento lo busca el módulo dueño por el mediador, dentro
   * de esta misma transacción. Una venta con otro documento ligado lo reemplaza (el anterior queda en la auditoría como `quitar`, con la venta como estaba).
   * @throws RecursoNoEncontrado si la venta o el documento no existen o no se ven.
   * @throws PeriodoCerradoEnGanaderia si la fecha de la venta cae dentro del cierre de Ganadería.
   * @throws DocumentoDeVentaYaLigado si el documento ya respalda otra venta de ganado.
   * @throws ModuloNoDisponible si el módulo del documento no está activo.
   */
  ejecutar(operador: Operador, { ventaId, solicitud }: Liga): Promise<FichaDeVentaDto> {
    const { unidadDeTrabajo, repositorio, documentosDeVenta, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const venta = await ventaExistente(repositorio, ventaId);
      await cierre.exigirAbierto(venta.instantanea().fecha);
      const documento = await documentosDeVenta.buscar(operador, solicitud);
      if (!documento) throw new RecursoNoEncontrado('El documento de venta');
      await this.exigirLibre(solicitud, { documentoId: documento.documentoId, ventaId });
      await this.dejarRastroDelReemplazo(operador, ventaId);
      venta.ligar({
        modulo: solicitud.modulo,
        documentoId: documento.documentoId,
        por: operador.usuarioId,
        en: new Date(),
      });
      await repositorio.guardar(venta);
      const enEvento = { modulo: solicitud.modulo, documentoId: documento.documentoId };
      await publicarVenta(this.dependencias, operador, { venta, evento: VentaDeGanadoLigada, documento: enEvento });
      return fichaDeVentaParaElOperador(this.dependencias, operador, ventaId);
    });
  }

  /** Reemplazar un documento ligado es quitarlo: queda la entrada `quitar` con la venta como estaba. */
  private async dejarRastroDelReemplazo(operador: Operador, ventaId: string): Promise<void> {
    const { repositorio, auditoria } = this.dependencias;
    const venta = await ventaExistente(repositorio, ventaId);
    if (venta.instantanea().documentoDeVentaId === null) return;
    const anterior = await fichaDeVenta(this.dependencias, operador, ventaId);
    await auditoria.registrar({ recurso: 'ganaderia.ventas', registroId: ventaId, accion: 'quitar', anterior });
  }

  /** El mismo documento no respalda dos ventas de ganado; el número solo se muestra si el operador ve esa venta. */
  private async exigirLibre(
    solicitud: SolicitudDeLigaDeVenta,
    { documentoId, ventaId }: { documentoId: string; ventaId: string },
  ): Promise<void> {
    const otra = await this.dependencias.repositorio.buscarPorDocumento(solicitud.modulo, documentoId);
    if (!otra || otra.id.valor === ventaId) return;
    const { numero, anioDeNumero } = otra.instantanea();
    throw new DocumentoDeVentaYaLigado(`El documento ya respalda la venta de ganado ${numero}/${anioDeNumero}.`);
  }
}

export class DesligarDocumentoDeVenta {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Quita el documento ligado a la venta (el documento sigue en su módulo). Queda en la auditoría como `quitar`, con la
   * venta como estaba.
   * @throws RecursoNoEncontrado si la venta no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha de la venta cae dentro del cierre de Ganadería.
   * @throws VentaSinDocumentoLigado si la venta no tiene documento.
   */
  ejecutar(operador: Operador, ventaId: string): Promise<FichaDeVentaDto> {
    const { unidadDeTrabajo, repositorio, auditoria, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const venta = await ventaExistente(repositorio, ventaId);
      await cierre.exigirAbierto(venta.instantanea().fecha);
      if (venta.instantanea().documentoDeVentaId === null)
        throw new VentaSinDocumentoLigado('La venta no tiene documento ligado.');
      const anterior = await fichaDeVenta(this.dependencias, operador, ventaId);
      venta.desligar();
      await repositorio.guardar(venta);
      await auditoria.registrar({ recurso: 'ganaderia.ventas', registroId: ventaId, accion: 'quitar', anterior });
      await publicarVenta(this.dependencias, operador, { venta, evento: VentaDeGanadoLigada });
      return fichaDeVentaParaElOperador(this.dependencias, operador, ventaId);
    });
  }
}
