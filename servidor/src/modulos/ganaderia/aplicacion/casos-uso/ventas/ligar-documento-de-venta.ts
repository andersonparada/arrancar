import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DocumentoDeVentaYaLigado, VentaSinDocumentoLigado } from '../../../dominio/errores-de-salidas.js';
import { VentaDeGanadoLigada } from '../../../dominio/eventos-de-salidas.js';
import type { ModuloDeDocumentoDeVenta } from '../../../dominio/tipos-de-salida.js';
import type { FichaDeVentaDto, SolicitudDeLigaDeVenta } from '../../dto/venta.dto.js';
import { ventaExistente, type DependenciasDeVentas } from './dependencias-de-ventas.js';
import { publicarVenta } from './eventos-de-ventas.js';
import { fichaDeVenta, fichaDeVentaParaElOperador } from './fichas-de-ventas.js';
import { respaldosOcupados } from './respaldos-ocupados.js';

type Candidato = { modulo: ModuloDeDocumentoDeVenta; documentoId: string; facturaId: string | null };

interface Liga {
  ventaId: string;
  solicitud: SolicitudDeLigaDeVenta;
}

export class LigarDocumentoDeVenta {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Liga la venta de ganado con su documento: la factura del Libro de ventas (por su número de autorización FEL) o la
   * venta de Ventas y cobros (por su número y su fecha). El documento lo busca el módulo dueño por el mediador, dentro
   * de esta misma transacción. Una venta con otro documento ligado lo reemplaza (el anterior queda en la auditoría como `quitar`, con la venta como estaba). Ligar no cambia existencias: el cierre de Ganadería no lo bloquea (§3.11).
   * @throws RecursoNoEncontrado si la venta o el documento no existen o no se ven.
   * @throws DocumentoDeVentaYaLigado si el documento ya respalda otra venta de ganado.
   * @throws ModuloNoDisponible si el módulo del documento no está activo.
   */
  ejecutar(operador: Operador, { ventaId, solicitud }: Liga): Promise<FichaDeVentaDto> {
    const { unidadDeTrabajo, repositorio, documentosDeVenta, candado } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await candado.tomarExclusivo();
      const venta = await ventaExistente(repositorio, ventaId);
      const documento = await documentosDeVenta.buscar(operador, solicitud);
      if (!documento) throw new RecursoNoEncontrado('El documento de venta');
      await this.exigirLibre(operador, ventaId, { ...documento, modulo: solicitud.modulo });
      await this.dejarRastroDelReemplazo(operador, ventaId);
      venta.ligar({
        modulo: solicitud.modulo,
        documentoId: documento.documentoId,
        facturaId: documento.facturaId,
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

  /**
   * El mismo respaldo (el documento, su factura o la venta de esa factura) no sirve a dos ventas de ganado; el número
   * solo se muestra si el operador ve la otra. A dos ligas simultáneas las detienen los únicos de la base.
   */
  private async exigirLibre(operador: Operador, ventaId: string, candidato: Candidato): Promise<void> {
    const { usados, delCandidato } = await respaldosOcupados(this.dependencias, operador, { ventaId, candidato });
    const otro = usados.find(({ ids }) => [...ids].some((id) => delCandidato.has(id)));
    if (!otro) return;
    const visible = await this.dependencias.repositorio.buscar(Identificador.desde(otro.ventaId));
    const cual = visible ? numeroConAnio(visible.instantanea().numero, visible.instantanea().anioDeNumero, '/') : null;
    throw new DocumentoDeVentaYaLigado(
      `El documento ya respalda ${cual ? `la venta de ganado ${cual}` : 'otra venta de ganado'}.`,
    );
  }
}

export class DesligarDocumentoDeVenta {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Quita el documento ligado a la venta (el documento sigue en su módulo). Queda en la auditoría como `quitar`, con la
   * venta como estaba.
   * @throws RecursoNoEncontrado si la venta no existe o no se ve.
   * @throws VentaSinDocumentoLigado si la venta no tiene documento.
   */
  ejecutar(operador: Operador, ventaId: string): Promise<FichaDeVentaDto> {
    const { unidadDeTrabajo, repositorio, auditoria, candado } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await candado.tomarExclusivo();
      const venta = await ventaExistente(repositorio, ventaId);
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
