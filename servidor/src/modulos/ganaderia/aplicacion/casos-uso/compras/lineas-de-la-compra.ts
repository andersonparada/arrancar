import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CompraDeGanadoLigada } from '../../../dominio/eventos-de-salidas.js';
import type { FichaDeCompraDto, SolicitudDeLineasDeCompra } from '../../dto/compra.dto.js';
import { compraExistente, type DependenciasDeCompras } from './dependencias-de-compras.js';
import { publicarCompra } from './eventos-de-compras.js';
import { fichaDeCompra, fichaDeCompraParaElOperador, ligarLineasDelLibro } from './fichas-de-compras.js';

export class LigarLineasDeCompra {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /**
   * Liga líneas del Libro de compras a una compra vigente (la del ganado, la del flete…).
   * @throws RecursoNoEncontrado si la compra o una línea no existen o no se ven.
   * @throws PeriodoCerradoEnGanaderia si la fecha de la compra cae dentro del cierre de Ganadería.
   * @throws CambioSinEfecto si la compra está anulada; LineaDelLibroYaLigada si una línea ya alimenta una compra.
   */
  ejecutar(
    operador: Operador,
    datos: { compraId: string; solicitud: SolicitudDeLineasDeCompra },
  ): Promise<FichaDeCompraDto> {
    const { unidadDeTrabajo, repositorio, hato, consultas } = this.dependencias;
    const { compraId, solicitud } = datos;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const compra = await compraExistente(repositorio, compraId);
      await hato.cierre.exigirAbierto(compra.instantanea().fecha);
      exigirVigente(compra.instantanea().estado);
      await ligarLineasDelLibro(this.dependencias, { compraId, nuevas: solicitud.lineas });
      const lineas = await consultas.lineas(compraId);
      await publicarCompra(this.dependencias, operador, { compra, evento: CompraDeGanadoLigada, lineas });
      return fichaDeCompraParaElOperador(this.dependencias, operador, compraId);
    });
  }
}

export class QuitarLineaDeCompra {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /**
   * Quita una línea del libro de la compra (el documento del libro queda libre). Queda en la auditoría como `quitar`, con
   * la compra como estaba.
   * @throws RecursoNoEncontrado si la compra o la línea no existen o no se ven.
   * @throws PeriodoCerradoEnGanaderia si la fecha de la compra cae dentro del cierre de Ganadería.
   */
  ejecutar(operador: Operador, datos: { compraId: string; lineaId: string }): Promise<FichaDeCompraDto> {
    const { unidadDeTrabajo, repositorio, hato, consultas, lineas } = this.dependencias;
    const { compraId, lineaId } = datos;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const compra = await compraExistente(repositorio, compraId);
      await hato.cierre.exigirAbierto(compra.instantanea().fecha);
      const anterior = await fichaDeCompra(this.dependencias, compraId);
      if (!(await lineas.quitar(compraId, lineaId))) throw new RecursoNoEncontrado('La línea de la compra');
      await hato.auditoria.registrar({
        recurso: 'ganaderia.compras',
        registroId: compraId,
        accion: 'quitar',
        anterior,
      });
      const quedan = await consultas.lineas(compraId);
      await publicarCompra(this.dependencias, operador, { compra, evento: CompraDeGanadoLigada, lineas: quedan });
      return fichaDeCompraParaElOperador(this.dependencias, operador, compraId);
    });
  }
}

function exigirVigente(estado: string): void {
  if (estado === 'anulado') throw new RecursoNoEncontrado('La compra vigente');
}
