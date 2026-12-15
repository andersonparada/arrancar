import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { BajaDeUnaVenta } from '../../../dominio/errores-de-salidas.js';
import type { FichaDeBajaDto } from '../../dto/baja.dto.js';
import type { SolicitudDeAnulacion } from '../../dto/compra.dto.js';
import { bajaExistente, type DependenciasDeBajas } from './dependencias-de-bajas.js';
import { fichaDeBaja } from './fichas-de-bajas.js';
import { SalidasDelHato } from './salidas-del-hato.js';

interface Anulacion {
  bajaId: string;
  solicitud: SolicitudDeAnulacion;
}

export class AnularBaja {
  private readonly salidas: SalidasDelHato;

  constructor(private readonly dependencias: DependenciasDeBajas) {
    this.salidas = new SalidasDelHato(dependencias);
  }

  /**
   * Anula una baja registrada por error: reabre la ubicación, categoría, propiedad, lote y lactancia que cerró y devuelve
   * el animal al hato. Queda en la auditoría con la baja como estaba (`anular`, recurso permanente).
   * @throws RecursoNoEncontrado si la baja no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha de la baja cae dentro del cierre de Ganadería.
   * @throws BajaDeUnaVenta si la baja es de una venta (se anula la venta).
   * @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve.
   */
  ejecutar(operador: Operador, { bajaId, solicitud }: Anulacion): Promise<FichaDeBajaDto> {
    const { unidadDeTrabajo, repositorio, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const baja = await bajaExistente(repositorio, bajaId);
      const { tipo, fecha } = baja.instantanea();
      if (tipo === 'venta') throw new BajaDeUnaVenta('La baja de una venta se anula anulando la venta.');
      await cierre.exigirAbierto(fecha);
      await this.salidas.anular(operador, baja, { por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo });
      return fichaDeBaja(this.dependencias, operador, bajaId);
    });
  }
}
