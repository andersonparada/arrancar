import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Ciclo, type DatosDeCiclo } from '../../../dominio/ciclo.js';
import { DivisionDeCiclo } from '../../../dominio/division-de-ciclo.js';
import { ParcelaConLabores } from '../../../dominio/errores-de-labores.js';
import { presupuestoProporcional } from '../../../dominio/presupuesto-proporcional.js';
import type { DivisionDto, SolicitudDeDivision, VistaDeDivisiones } from '../../dto/division.dto.js';
import { SinPermisoParaCopiarPresupuesto } from '../../errores-de-costos.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { comprobarAsociadosDelPrincipal } from '../ciclos/comprobar-asociados-del-principal.js';
import { cicloExistente, pedidoDeAreaDe } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';
import { trasladarEnElAuxiliar } from './filas-de-traslado.js';
import { exigirDivisible, planearDivision, type PlanDeDivision } from './planear-division.js';

interface Division {
  origen: Ciclo;
  plan: PlanDeDivision;
  solicitud: SolicitudDeDivision;
}

/** Los datos del ciclo nuevo: lo del origen (cultivo, variedad, fechas) más lo que se decidió al dividir. */
function datosDelCicloNuevo({ origen, plan, solicitud }: Division): DatosDeCiclo {
  const datos = origen.instantanea();
  return {
    codigo: solicitud.codigo,
    nombre: solicitud.nombre,
    localidadId: datos.localidadId,
    clase: datos.clase,
    cultivoId: datos.cultivoId,
    variedadId: datos.variedadId,
    destinoId: solicitud.destinoId,
    plantacionId: null,
    asociadoACicloId: datos.asociadoACicloId,
    divididoDeCicloId: datos.id.valor,
    fechaDeSiembraPlaneada: datos.fechaDeSiembraPlaneada,
    fechaDeCosechaEsperada: datos.fechaDeCosechaEsperada,
    produccionEsperada: solicitud.produccionEsperada,
    observaciones: solicitud.observaciones,
    parcelas: plan.parcelas.nuevas,
  };
}

export class DividirCiclo {
  constructor(private readonly dependencias: DependenciasDeDivisiones) {}

  /**
   * Divide un ciclo anual en curso en dos: el ciclo nuevo (con su destino) recibe las parcelas y el área elegidas y, rubro
   * por rubro, la parte del costo acumulado en proporción a los m² que pasan; el último rubro absorbe el redondeo. Es
   * una sola transacción, con el origen y las parcelas bloqueados, y deja en la auditoría el origen como estaba. Con
   * `copiarPresupuesto` el ciclo nuevo recibe también la parte proporcional del presupuesto de los meses que faltan
   * (Prototype, como `CopiarPresupuesto`); el presupuesto del origen no cambia.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws SinPermisoParaCopiarPresupuesto si pide copiar el presupuesto sin poder editar ciclos.
   * @throws RecursoNoEncontrado si el ciclo, el destino o una parcela no existen o el operador no los ve.
   * @throws CicloNoDivisible, CicloConCosechas, DivisionAnteriorAlCosto, DivisionInvalida, ParcelaConLabores,
   *   CicloConAsociadosAbiertos o AreaSembradaMayorQueUtil si no se puede dividir así.
   * @throws RecursoDuplicado si el código del ciclo nuevo ya existe.
   */
  ejecutar(
    operador: Operador,
    entrada: { cicloId: string; solicitud: SolicitudDeDivision; vista: VistaDeDivisiones },
  ): Promise<DivisionDto> {
    const { unidadDeTrabajo, ciclos, consultasDeCiclos, consultas, auditoria } = this.dependencias;
    const { cicloId, solicitud } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      if (solicitud.copiarPresupuesto && !entrada.vista.puedeEditarCiclos) throw new SinPermisoParaCopiarPresupuesto();
      const origen = await cicloExistente(ciclos, cicloId);
      exigirDivisible(origen);
      await this.comprobarDestino(solicitud.destinoId);
      const anterior = await consultasDeCiclos.obtener(cicloId);
      const plan = await planearDivision(this.dependencias, operador, { origen, ...solicitud });
      await this.rebajarOrigen({ origen, plan, solicitud });
      const nuevo = await this.crearNuevo(operador, { origen, plan, solicitud });
      const division = await this.registrar(operador, { origen, nuevo, plan, fecha: solicitud.fecha });
      if (solicitud.copiarPresupuesto)
        await this.copiarPresupuesto(operador, { origen, nuevo, plan, fecha: solicitud.fecha });
      const registroId = division.id.valor;
      await auditoria.registrar({ recurso: 'cultivos.divisiones-de-ciclo', registroId, accion: 'dividir', anterior });
      return consultas.obtener(registroId);
    });
  }

  /** Al ciclo nuevo, la parte proporcional del presupuesto del origen que falta; en la misma transacción de la división. */
  private async copiarPresupuesto(
    operador: Operador,
    entrada: { origen: Ciclo; nuevo: Ciclo; plan: PlanDeDivision; fecha: string },
  ): Promise<void> {
    const { origen, nuevo, plan, fecha } = entrada;
    const renglones = await this.dependencias.presupuesto.deCiclo(origen.id.valor);
    const copias = presupuestoProporcional(renglones, {
      fechaDeLaDivision: fecha,
      proporcion: plan.parcelas,
      contexto: {
        empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
        cicloId: nuevo.id.valor,
        localidadId: nuevo.instantanea().localidadId,
      },
    });
    if (copias.length > 0) await this.dependencias.presupuesto.agregar(copias);
  }

  private async comprobarDestino(destinoId: string | null): Promise<void> {
    if (destinoId && !(await this.dependencias.referencias.destinoExiste(destinoId)))
      throw new RecursoNoEncontrado('El destino');
  }

  /** El origen conserva lo que no pasó: una parcela con labores no sale de él (las labores apuntan a ella). */
  private async rebajarOrigen({ origen, plan, solicitud }: Division): Promise<void> {
    const { referencias, ciclos } = this.dependencias;
    const cicloId = origen.id.valor;
    const { quedan } = plan.parcelas;
    const antes = origen.instantanea().parcelas.map((parcela) => parcela.parcelaId);
    const quitadas = antes.filter((id) => !quedan.some((parcela) => parcela.parcelaId === id));
    if ((await referencias.parcelasConLabores(cicloId, quitadas)).length > 0) throw new ParcelaConLabores();
    if (origen.instantanea().asociadoACicloId === null) {
      const areas = quedan.map(({ parcelaId, areaSembradaCentesimas: areaCentesimas }) => ({
        parcelaId,
        areaCentesimas,
      }));
      await comprobarAsociadosDelPrincipal(referencias, { cicloId, parcelas: areas });
    }
    origen.cambiarParcelas(quedan, solicitud.produccionEsperadaDelOrigen);
    await ciclos.guardar(origen);
  }

  /** El ciclo nuevo: mismo cultivo, variedad y siembra que el origen, ya en curso, con su destino y sus parcelas. */
  private async crearNuevo(operador: Operador, division: Division): Promise<Ciclo> {
    const datos = datosDelCicloNuevo(division);
    const { fechaDeSiembra, fechaDeSiembraPlaneada } = division.origen.instantanea();
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const nuevo = Ciclo.crearDividido(empresaId, datos, fechaDeSiembra ?? fechaDeSiembraPlaneada);
    await this.dependencias.validador.validar(operador, pedidoDeAreaDe(nuevo, datos.parcelas));
    await this.dependencias.ciclos.agregar(nuevo);
    return nuevo;
  }

  /** La división con sus renglones y las filas del auxiliar: sale del origen y entra al nuevo. */
  private async registrar(
    operador: Operador,
    entrada: { origen: Ciclo; nuevo: Ciclo; plan: PlanDeDivision; fecha: string },
  ): Promise<DivisionDeCiclo> {
    const { origen, nuevo, plan, fecha } = entrada;
    const division = DivisionDeCiclo.registrar(Identificador.desde(operador.empresaId), {
      localidadId: origen.instantanea().localidadId,
      cicloDeOrigenId: origen.id.valor,
      cicloNuevoId: nuevo.id.valor,
      fecha,
      areaTrasladadaCentesimas: plan.parcelas.trasladadaCentesimas,
      areaDelOrigenCentesimas: plan.parcelas.delOrigenCentesimas,
      renglones: plan.renglones,
    });
    await this.dependencias.repositorio.agregar(division);
    await trasladarEnElAuxiliar(this.dependencias.auxiliar, division, { fecha, esReversa: false });
    return division;
  }
}
