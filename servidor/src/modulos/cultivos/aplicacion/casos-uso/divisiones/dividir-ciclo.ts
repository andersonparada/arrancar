import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Ciclo, type DatosDeCiclo } from '../../../dominio/ciclo.js';
import { DivisionDeCiclo } from '../../../dominio/division-de-ciclo.js';
import { exigirParcelasSinCosechas } from '../ciclos/exigir-parcelas-sin-cosechas.js';
import { ParcelaConLabores } from '../../../dominio/errores-de-labores.js';
import { repartirPresupuesto } from '../../../dominio/presupuesto-proporcional.js';
import type { RenglonDePresupuesto } from '../../../dominio/renglon-de-presupuesto.js';
import type { DivisionDto, SolicitudDeDivision, VistaDeDivisiones } from '../../dto/division.dto.js';
import { SinPermisoParaCopiarPresupuesto } from '../../errores-de-costos.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { comprobarAsociadosDelPrincipal } from '../ciclos/comprobar-asociados-del-principal.js';
import { cicloExistente, pedidoDeAreaDe } from '../ciclos/dependencias-de-ciclos.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';
import { trasladarEnElAuxiliar } from './filas-de-traslado.js';
import { exigirDivisible, planearDivision, type PlanDeDivision } from './planear-division.js';
import { repartirProduccionesEsperadasDeLaDivision } from './repartir-producciones-esperadas.js';

/** El renglón como estaba, para la auditoría de la división. */
function resumenDeRenglon(renglon: RenglonDePresupuesto) {
  const { id, empresaId: _empresa, cicloId: _ciclo, localidadId: _localidad, ...datos } = renglon.instantanea();
  return { id: id.valor, ...datos };
}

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
   * una sola transacción, con el origen y las parcelas bloqueados, y deja en la auditoría el origen como estaba (con
   * su presupuesto y sus producciones esperadas). La producción esperada de cada coproducto se reparte entre los dos
   * ciclos en la proporción del área que pasa. El presupuesto del origen se rebaja siempre en la misma proporción (todos los meses) para que lo
   * que pasa no cuente dos veces; con `copiarPresupuesto` el ciclo nuevo recibe exactamente lo rebajado.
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
    const { unidadDeTrabajo, ciclos, consultas } = this.dependencias;
    const { cicloId, solicitud } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      if (solicitud.copiarPresupuesto && !entrada.vista.puedeEditarCiclos) throw new SinPermisoParaCopiarPresupuesto();
      const origen = await cicloExistente(ciclos, cicloId);
      exigirDivisible(origen);
      await this.comprobarDestino(solicitud.destinoId);
      const anterior = await this.origenComoEstaba(cicloId);
      const plan = await planearDivision(this.dependencias, operador, { origen, ...solicitud });
      await this.rebajarOrigen({ origen, plan, solicitud });
      const nuevo = await this.crearNuevo(operador, { origen, plan, solicitud });
      await repartirProduccionesEsperadasDeLaDivision(this.dependencias, operador, { origen, nuevo, plan });
      const division = await this.registrar(operador, { origen, nuevo, plan, fecha: solicitud.fecha });
      await this.repartirElPresupuesto(operador, { division, nuevo, plan, copiar: solicitud.copiarPresupuesto });
      await this.auditar(division, { cicloId, anterior });
      return consultas.obtener(division.id.valor);
    });
  }

  /** El origen como estaba para la auditoría: el ciclo, su presupuesto y sus producciones esperadas por coproducto. */
  private async origenComoEstaba(cicloId: string): Promise<object> {
    const ciclo = await this.dependencias.consultasDeCiclos.obtener(cicloId);
    const renglones = await this.dependencias.presupuesto.deCiclo(cicloId);
    const produccionesEsperadas = await this.dependencias.produccionesEsperadas.consultas.listar(cicloId);
    return { ...ciclo, presupuesto: renglones.map(resumenDeRenglon), produccionesEsperadas };
  }

  /** La auditoría de la división: el origen como estaba y, aparte, cómo quedó su producción esperada. */
  private async auditar(division: DivisionDeCiclo, entrada: { cicloId: string; anterior: object }): Promise<void> {
    const despuesDeDividir = await this.origenComoQuedo(entrada.cicloId);
    await this.dependencias.auditoria.registrar({
      ...{ recurso: 'cultivos.divisiones-de-ciclo', registroId: division.id.valor, accion: 'dividir' },
      anterior: { ...entrada.anterior, despuesDeDividir },
    });
  }

  /** Cómo quedó la producción esperada del origen al dividir: con ella se sabe, al anular, si alguien la cambió después. */
  private async origenComoQuedo(cicloId: string) {
    const ciclo = await this.dependencias.consultasDeCiclos.obtener(cicloId);
    const producciones = await this.dependencias.produccionesEsperadas.consultas.listar(cicloId);
    return {
      produccionEsperada: ciclo.produccionEsperada,
      produccionesEsperadas: producciones.map(({ articuloId, cantidad }) => ({ articuloId, cantidad })),
    };
  }

  /**
   * Rebaja el presupuesto del origen en la proporción de la división (siempre) y, si se pidió, pone lo rebajado en el
   * ciclo nuevo; guarda el rastro de cada renglón para deshacer. Mismo mecanismo que `CopiarPresupuesto`.
   */
  private async repartirElPresupuesto(
    operador: Operador,
    entrada: { division: DivisionDeCiclo; nuevo: Ciclo; plan: PlanDeDivision; copiar: boolean },
  ): Promise<void> {
    const { division, nuevo, plan, copiar } = entrada;
    const { presupuesto, repositorio } = this.dependencias;
    const { cicloDeOrigenId } = division.instantanea();
    const repartos = repartirPresupuesto(await presupuesto.deCiclo(cicloDeOrigenId), {
      proporcion: plan.parcelas,
      contexto: {
        empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
        cicloId: nuevo.id.valor,
        localidadId: nuevo.instantanea().localidadId,
      },
    });
    for (const { origen, eliminarOrigen } of repartos)
      await (eliminarOrigen ? presupuesto.eliminar(origen.id) : presupuesto.guardar(origen));
    if (copiar) await presupuesto.agregar(repartos.map((reparto) => reparto.copia));
    await repositorio.agregarRebajas(
      division,
      repartos.map(({ rebaja, copia }) => ({ ...rebaja, renglonNuevoId: copiar ? copia.id.valor : null })),
    );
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
    await exigirParcelasSinCosechas(referencias, { cicloId, parcelaIds: quitadas });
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
      politicaDeCostoTardio: await this.dependencias.configuracion.politicaDeCostoTardio(operador),
    });
    await this.dependencias.repositorio.agregar(division);
    await trasladarEnElAuxiliar(this.dependencias.auxiliar, division, { fecha, esReversa: false });
    return division;
  }
}
