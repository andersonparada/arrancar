import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CargoDeDepreciacion } from '../../../dominio/cargo-de-depreciacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CargoInvalido } from '../../../dominio/errores-de-cargos.js';
import { exigirMesDeCargo } from '../../../dominio/reglas-de-cargos.js';
import type {
  CargoDto,
  CargoSolicitado,
  SolicitudDeCargos,
  VistaDeCargos,
} from '../../dto/cargo-de-depreciacion.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import {
  avisosDeFecha,
  avisosDelInicioContable,
  datosDeEventoDeCargo,
  fechaContableDelCargo,
  publicarCargo,
  type DependenciasDeCargos,
} from './dependencias-de-cargos.js';
import { PreparadorDeCargo, type CargoPreparado, type ContextoDeCargo } from './preparar-cargo.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

/**
 * Los cargos pedidos en orden de activo: dos personas cargando a la vez toman los candados en el mismo orden. Dentro de
 * un activo, primero los renglones con monto y al final el automático, que lleva lo que falta.
 */
function enOrdenDeCandados(cargos: CargoSolicitado[]): CargoSolicitado[] {
  const sinMonto = (cargo: CargoSolicitado) => (cargo.monto === null ? 1 : 0);
  return [...cargos].sort(
    (a, b) =>
      a.activoFijoId.localeCompare(b.activoFijoId) ||
      sinMonto(a) - sinMonto(b) ||
      (a.cicloId ?? '').localeCompare(b.cicloId ?? ''),
  );
}

export class RegistrarCargosDeDepreciacion {
  private readonly preparador: PreparadorDeCargo;

  constructor(private readonly dependencias: DependenciasDeCargos) {
    this.preparador = new PreparadorDeCargo(dependencias);
  }

  /**
   * Carga la depreciación de un mes de varios activos de una localidad, todo o nada: la plantación a su campaña abierta,
   * y la maquinaria a la bolsa común (o un activo dedicado a un ciclo). Agrega al auxiliar una fila por cargo con ciclo y
   * anuncia cada cargo. Solo se carga lo que Activos fijos ya cerró, y lo cargado de un activo no pasa de su depreciación.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si la localidad, un activo, un ciclo o un rubro no existen o el operador no los ve.
   * @throws CargoInvalido, DepreciacionNoDisponible, CampanaNoAbiertaEnElMes, CargoDeDepreciacionRepetido o
   *   CargoMayorQueLaDepreciacion si no se puede cargar eso (ver `PreparadorDeCargo`).
   * @throws LaborDeCicloCerrado si un ciclo está cerrado o anulado.
   */
  ejecutar(operador: Operador, entrada: { solicitud: SolicitudDeCargos; vista: VistaDeCargos }): Promise<CargoDto[]> {
    const { unidadDeTrabajo, consultas, referencias } = this.dependencias;
    const { solicitud, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(vista);
      exigirMesDeCargo(solicitud.mes);
      if (solicitud.cargos.length === 0) throw new CargoInvalido('Elija al menos un activo para cargar.');
      if (!(await referencias.localidadVisible(solicitud.localidadId))) throw new RecursoNoEncontrado('La localidad');
      const fecha = await fechaContableDelCargo(this.dependencias, { operador, mes: solicitud.mes });
      const contexto = await this.contexto(operador, { solicitud, fecha: fecha.fecha });
      const ids = await this.registrar(operador, { contexto, cargos: enOrdenDeCandados(solicitud.cargos) });
      const delInicio = await avisosDelInicioContable(this.dependencias, { operador, mes: solicitud.mes });
      const avisos = [...avisosDeFecha(fecha), ...delInicio];
      return unoPorUno(ids, async (id) => ({ ...(await consultas.obtener(id)), avisos }));
    });
  }

  /** Pregunta una sola vez la depreciación del mes de todos los activos pedidos y lo que Cultivos sabe de ellos. */
  private async contexto(
    operador: Operador,
    entrada: { solicitud: SolicitudDeCargos; fecha: string },
  ): Promise<ContextoDeCargo> {
    const { solicitud, fecha } = entrada;
    const { depreciacion, activos } = this.dependencias;
    const activoIds = [...new Set(solicitud.cargos.map((cargo) => cargo.activoFijoId))];
    await this.dependencias.repositorio.bloquearMes(solicitud.mes, 'compartido');
    const filas = await depreciacion.delMes(operador, { activoIds, mes: solicitud.mes });
    return {
      localidadId: solicitud.localidadId,
      mes: solicitud.mes,
      fecha,
      depreciaciones: new Map(filas.map((fila) => [fila.activoId, fila])),
      activos: await activos.datosDe(activoIds),
    };
  }

  private async registrar(
    operador: Operador,
    entrada: { contexto: ContextoDeCargo; cargos: CargoSolicitado[] },
  ): Promise<string[]> {
    const ids: string[] = [];
    for (const pedido of entrada.cargos) {
      const preparado = await this.preparador.preparar(entrada.contexto, pedido);
      const cargo = CargoDeDepreciacion.registrar(Identificador.desde<'Empresa'>(operador.empresaId), preparado.datos);
      await this.guardar(operador, { cargo, preparado });
      ids.push(cargo.id.valor);
    }
    return ids;
  }

  /** Guarda el cargo, su fila del auxiliar (solo con ciclo), el ciclo en curso y el evento. */
  private async guardar(operador: Operador, entrada: { cargo: CargoDeDepreciacion; preparado: CargoPreparado }) {
    const { cargo, preparado } = entrada;
    await this.dependencias.repositorio.agregar(cargo);
    await this.cargarAlCiclo(cargo, preparado.ciclo);
    const claseDeActivoId = preparado.activo.claseId;
    await publicarCargo(
      this.dependencias,
      datosDeEventoDeCargo({ empresaId: operador.empresaId, ciclo: preparado.ciclo, cargo, claseDeActivoId }),
    );
  }

  /** La fila del auxiliar del ciclo y, si estaba planificado, el ciclo en curso; la bolsa no tiene auxiliar. */
  private async cargarAlCiclo(cargo: CargoDeDepreciacion, ciclo: Ciclo | null): Promise<void> {
    const { id, empresaId, fecha, cicloId, localidadId, rubroId, montoCentavos } = cargo.instantanea();
    if (!ciclo || !cicloId) return;
    ciclo.exigirHechoAnteriorAlOcupanteNuevo(fecha);
    await this.dependencias.auxiliar.agregar({
      empresaId: empresaId.valor,
      cicloId,
      localidadId,
      fecha,
      rubroId,
      parcelaId: null,
      origen: 'depreciacion',
      origenId: id.valor,
      montoCentavos,
      esReversa: false,
    });
    if (ciclo.ponerEnCurso()) await this.dependencias.ciclos.guardar(ciclo);
  }
}
