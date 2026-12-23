import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { maximoDe } from '../abonos/maximo-del-descuento.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  esVisible,
  proyectarDescuento,
  type DescuentoDto,
  type FiltroDeDescuentos,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import { conAcciones } from '../../dto/acciones-de-descuento.js';
import type { DependenciasDeDescuentos } from './dependencias-de-descuentos.js';

type Lectura = Pick<DependenciasDeDescuentos, 'unidadDeTrabajo' | 'consultas'>;

export class ListarDescuentos {
  constructor(private readonly dependencias: Lectura) {}

  /** Los descuentos que el usuario ve; sin ver embargos, estos no aparecen; sin ver montos, el dinero sale en blanco. */
  ejecutar(
    operador: Operador,
    datos: { filtro: FiltroDeDescuentos; vista: VistaDeDescuentos },
  ): Promise<DescuentoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listar(datos.filtro))
        .filter((descuento) => esVisible(descuento, datos.vista))
        .map((descuento) => proyectarDescuento(conAcciones(descuento), datos.vista)),
    );
  }
}

export class ObtenerDescuento {
  constructor(private readonly dependencias: Lectura) {}

  /** @throws RecursoNoEncontrado si no existe, el usuario no lo ve o es un embargo y no ve embargos. */
  ejecutar(operador: Operador, datos: { descuentoId: string; vista: VistaDeDescuentos }): Promise<DescuentoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await consultas.obtener(datos.descuentoId);
      if (!esVisible(descuento, datos.vista)) throw new RecursoNoEncontrado('El descuento');
      const maximoAReintegrar = deCentavos(maximoDe(descuento));
      return proyectarDescuento({ ...conAcciones(descuento), maximoAReintegrar }, datos.vista);
    });
  }
}

export class ListarConceptosElegibles {
  constructor(private readonly dependencias: Lectura) {}

  /** Lo que se puede elegir como concepto en cada clase; vale para quien ve descuentos, sin ver los conceptos. */
  ejecutar(operador: Operador) {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.conceptosElegibles());
  }
}
