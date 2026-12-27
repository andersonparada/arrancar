import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { cambiosDeClase } from './cambios-de-clase.js';
import {
  exigirPermisosDeEmbargos,
  ubicacionDeLaOrden,
  type DependenciasDeEmbargos,
} from './dependencias-de-embargos.js';
import { faltanteDeAlimentos } from './faltante-de-alimentos.js';

type Datos = {
  descuentoId: string;
  /** Lo que se escribiría al corregir; sin escribirlo, lo que la orden tiene. */
  alimentosAtrasadosDesde?: string | undefined;
  alcanzaIndemnizacion?: boolean | undefined;
  vista: VistaDeDescuentos;
};

export class VerLaClase {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /**
   * Las veces que se corrigió la clase de una orden y lo que faltó retener, por período, si es o fuera de alimentos.
   * @throws EmbargosSinPermiso, MontosSinPermiso o RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEmbargos(datos.vista);
    const { descuentoId } = datos;
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await ubicacionDeLaOrden(this.dependencias.descuentos, descuentoId);
      const orden = await this.dependencias.consultas.obtener(descuentoId);
      const supuestos = {
        alimentosAtrasadosDesde: datos.alimentosAtrasadosDesde ?? orden.alimentosAtrasadosDesde,
        alcanzaIndemnizacion: datos.alcanzaIndemnizacion ?? orden.alcanzaIndemnizacion,
      };
      return {
        cambios: await cambiosDeClase(this.dependencias, operador, descuentoId),
        faltante: await faltanteDeAlimentos(this.dependencias, descuentoId, supuestos),
      };
    });
  }
}
