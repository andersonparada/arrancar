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
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { conAcciones } from '../../dto/acciones-de-descuento.js';
import type { DineroGuardadoDeVentas } from '../../puertos/puertos-del-dinero-guardado.js';
import type { DependenciasDeDescuentos } from './dependencias-de-descuentos.js';
import { losQueSeDevuelvenConElFiniquito, type LecturaDeDevolucion } from './devolucion-con-el-finiquito.js';

type Lectura = Pick<DependenciasDeDescuentos, 'unidadDeTrabajo' | 'consultas'>;
type LecturaDeLaFicha = Lectura & Pick<LecturaDeDevolucion, 'finiquito'>;

type ConLoGuardado = LecturaDeLaFicha & { dineroGuardado: Pick<DineroGuardadoDeVentas, 'salioDeAhi'> };

/** Si el anticipo en efectivo salió del dinero guardado; en los demás descuentos no se pregunta. */
async function conLoGuardado(
  { dineroGuardado }: ConLoGuardado,
  operador: Operador,
  descuento: DescuentoDto,
): Promise<DescuentoDto> {
  if (descuento.formaDePago !== 'efectivo_sin_banco') return descuento;
  const documento = { anticipoDePlanillaId: descuento.id };
  return { ...descuento, salioDelDineroGuardado: await dineroGuardado.salioDeAhi(operador, documento) };
}

/** Agrega a cada embargo lo que espera a otra persona. Solo recibe lo que quien mira puede ver. */
async function conPendientes({ consultas }: Lectura, descuentos: DescuentoDto[]): Promise<DescuentoDto[]> {
  const embargos = descuentos.filter(({ clase }) => esEmbargo(clase)).map(({ id }) => id);
  if (embargos.length === 0) return descuentos;
  const pendientes = await consultas.solicitudesPendientes(embargos);
  return descuentos.map((descuento) =>
    esEmbargo(descuento.clase)
      ? { ...descuento, solicitudesPendientes: pendientes.get(descuento.id) ?? [] }
      : descuento,
  );
}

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
      const completos = await conPendientes(this.dependencias, visibles);
      return (await conDevolucion(this.dependencias, operador, completos)).map((descuento) =>
        proyectarDescuento(conAcciones(descuento), datos.vista),
      );
    });
  }
}

export class ObtenerDescuento {
  constructor(private readonly dependencias: ConLoGuardado) {}

  /** @throws RecursoNoEncontrado si no existe, el usuario no lo ve o es un embargo y no ve embargos. */
  ejecutar(operador: Operador, datos: { descuentoId: string; vista: VistaDeDescuentos }): Promise<DescuentoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await consultas.obtener(datos.descuentoId);
      if (!esVisible(descuento, datos.vista)) throw new RecursoNoEncontrado('El descuento');
      const maximoAReintegrar = deCentavos(maximoDe(descuento));
      const conSolicitudes = await conPendientes(this.dependencias, [descuento]);
      const [completo] = await conDevolucion(this.dependencias, operador, conSolicitudes);
      const ficha = proyectarDescuento({ ...conAcciones(completo!), maximoAReintegrar }, datos.vista);
      return conLoGuardado(this.dependencias, operador, ficha);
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
