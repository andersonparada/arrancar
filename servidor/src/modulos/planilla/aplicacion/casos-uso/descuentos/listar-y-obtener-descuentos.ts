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
import { losQueSeDevuelvenConElFiniquito, type LecturaDeDevolucion } from './devolucion-con-el-finiquito.js';

type Lectura = Pick<DependenciasDeDescuentos, 'unidadDeTrabajo' | 'consultas'>;
type LecturaDeLaFicha = Lectura & Pick<LecturaDeDevolucion, 'finiquito'>;

/** Agrega a cada descuento si su reintegro se puede devolver con el finiquito. */
async function conDevolucion(
  dependencias: LecturaDeLaFicha,
  operador: Operador,
  descuentos: DescuentoDto[],
): Promise<DescuentoDto[]> {
  const ids = descuentos.map(({ id }) => id);
  const vanAlFiniquito = await losQueSeDevuelvenConElFiniquito(dependencias, operador, ids);
  return descuentos.map((descuento) => ({ ...descuento, seDevuelveConElFiniquito: vanAlFiniquito.has(descuento.id) }));
}

export class ListarDescuentos {
  constructor(private readonly dependencias: LecturaDeLaFicha) {}

  /** Los descuentos que el usuario ve; sin ver embargos, estos no aparecen; sin ver montos, el dinero sale en blanco. */
  ejecutar(
    operador: Operador,
    datos: { filtro: FiltroDeDescuentos; vista: VistaDeDescuentos },
  ): Promise<DescuentoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const visibles = (await consultas.listar(datos.filtro)).filter((descuento) => esVisible(descuento, datos.vista));
      return (await conDevolucion(this.dependencias, operador, visibles)).map((descuento) =>
        proyectarDescuento(conAcciones(descuento), datos.vista),
      );
    });
  }
}

export class ObtenerDescuento {
  constructor(private readonly dependencias: LecturaDeLaFicha) {}

  /** @throws RecursoNoEncontrado si no existe, el usuario no lo ve o es un embargo y no ve embargos. */
  ejecutar(operador: Operador, datos: { descuentoId: string; vista: VistaDeDescuentos }): Promise<DescuentoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await consultas.obtener(datos.descuentoId);
      if (!esVisible(descuento, datos.vista)) throw new RecursoNoEncontrado('El descuento');
      const maximoAReintegrar = deCentavos(maximoDe(descuento));
      const [completo] = await conDevolucion(this.dependencias, operador, [descuento]);
      return proyectarDescuento({ ...conAcciones(completo!), maximoAReintegrar }, datos.vista);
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
