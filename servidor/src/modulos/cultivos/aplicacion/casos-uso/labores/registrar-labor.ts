import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { avisosDeLabor } from '../../../dominio/avisos-de-labor.js';
import { baseDelJornal } from '../../../dominio/carga-laboral.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { jornalesSeAnotanEnElDia } from '../../../dominio/errores-de-labores-del-dia.js';
import { Labor } from '../../../dominio/labor.js';
import type { LaborDto, SolicitudDeLabor, VistaDeCostos } from '../../dto/labor.dto.js';
import { ArmadorDeDatosDeLabor, type LaborArmada } from './armar-datos-de-labor.js';
import {
  cicloAbiertoParaLabores,
  datosDeEventoDeJornales,
  publicarDevengo,
  type DependenciasDeLabores,
} from './dependencias-de-labores.js';
import { laborParaVer } from './recortar-labor.js';

/** Clave del correlativo de las labores por empresa y año. */
const CLAVE_DE_CORRELATIVO = 'cultivos.labores';

const comoTexto = (centavos: number | null) => (centavos === null ? null : deCentavos(centavos));

export class RegistrarLabor {
  private readonly armador: ArmadorDeDatosDeLabor;

  constructor(private readonly dependencias: DependenciasDeLabores) {
    this.armador = new ArmadorDeDatosDeLabor({
      referencias: dependencias.referencias,
      configuracion: dependencias.configuracion,
      fechaDeInicio: dependencias.fechaDeInicio,
    });
  }

  /**
   * Registra la labor y su detalle, carga el costo de los jornales con su carga laboral en el auxiliar del ciclo y
   * anuncia el devengo. Un ciclo planificado pasa a «en curso». La tarifa solo la puede fijar quien ve costos y puede
   * cambiarla; si llega sin ese permiso se rechaza, nunca se ignora. Una tarifa distinta de la de la empresa queda en
   * la auditoría con lo propuesto y lo confirmado.
   * @throws RecursoNoEncontrado si el ciclo, el tipo de labor, el jornalero o la máquina no existen o el operador no los ve.
   * @throws LaborDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws FechaDeLaborInvalida, JornalesNoSonMedios, TarifaSinPermiso, TarifaNoConfigurada, BonificacionNoConfigurada
   *   o LaborInvalida si algo no cumple las reglas.
   */
  ejecutar(operador: Operador, entrada: { solicitud: SolicitudDeLabor; vista: VistaDeCostos }): Promise<LaborDto> {
    const { unidadDeTrabajo, ciclos, reloj, consultas, correlativos } = this.dependencias;
    const { solicitud, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloAbiertoParaLabores(ciclos, solicitud.cicloId);
      const hoy = await reloj.hoy(operador);
      await this.exigirQueAdmitaJornales(operador, solicitud);
      const armada = await this.armador.armar({ operador, ciclo, solicitud, vista, hoy });
      ciclo.exigirHechoAnteriorAlOcupanteNuevo(armada.datos.fecha);
      const numero = await correlativos.siguiente(CLAVE_DE_CORRELATIVO, armada.datos.fecha);
      const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
      const labor = Labor.registrar({ empresaId, ...numero }, armada.datos);
      await this.guardar(operador, { ciclo, labor });
      await this.auditarTarifa(labor, armada);
      const dto = await consultas.obtener(labor.id.valor);
      return laborParaVer({ ...dto, avisos: this.avisos(armada) }, vista);
    });
  }

  /** Desde la fecha en que se anotan en «El día de la cuadrilla», aquí solo van la máquina y el área. */
  private async exigirQueAdmitaJornales(operador: Operador, { fecha, jornales }: SolicitudDeLabor): Promise<void> {
    if (Number(jornales) === 0) return;
    const desde = await this.dependencias.jornales.rigeDesde(operador);
    if (desde !== null && fecha >= desde) throw jornalesSeAnotanEnElDia();
  }

  /** Guarda la labor, su fila del auxiliar, el ciclo en curso y el evento del devengo. */
  private async guardar(operador: Operador, { ciclo, labor }: { ciclo: Ciclo; labor: Labor }): Promise<void> {
    const { repositorio, auxiliar, ciclos } = this.dependencias;
    const { id, empresaId, fecha, cicloId, localidadId, rubroId, parcelaId } = labor.instantanea();
    await repositorio.agregar(labor);
    if (labor.totalCentavos > 0) {
      const origen = { origen: 'jornales', origenId: id.valor, esReversa: false };
      await auxiliar.agregar({
        ...origen,
        empresaId: empresaId.valor,
        cicloId,
        localidadId,
        fecha,
        rubroId,
        parcelaId,
        montoCentavos: labor.totalCentavos,
      });
      await publicarDevengo(
        this.dependencias,
        datosDeEventoDeJornales({ empresaId: operador.empresaId, ciclo, labor, fecha }),
      );
    }
    if (ciclo.ponerEnCurso()) await ciclos.guardar(ciclo);
  }

  /** Una tarifa escrita distinta de la propuesta por la empresa deja rastro: lo propuesto y lo confirmado. */
  private async auditarTarifa(labor: Labor, { datos, parametros, tarifaEscrita }: LaborArmada): Promise<void> {
    if (!tarifaEscrita || datos.tarifaCentavos === parametros.tarifaCentavos) return;
    await this.dependencias.auditoria.registrar({
      recurso: 'cultivos.labores',
      registroId: labor.id.valor,
      accion: 'corregir',
      anterior: {
        tarifaPropuesta: comoTexto(parametros.tarifaCentavos),
        tarifaConfirmada: comoTexto(datos.tarifaCentavos),
      },
    });
  }

  private avisos({ datos, parametros }: LaborArmada) {
    const baseCentavos = baseDelJornal({
      tarifaCentavos: datos.tarifaCentavos ?? 0,
      bonificacionCentavos: datos.bonificacionCentavos,
      factorDePrestaciones: datos.factorDePrestaciones,
      factorDeCuotasPatronales: datos.factorDeCuotasPatronales,
    });
    return avisosDeLabor({
      medios: datos.medios,
      mediosConIgss: datos.mediosConIgss,
      factorDePrestaciones: datos.factorDePrestaciones,
      baseCentavos,
      salarioMinimoCentavos: parametros.salarioMinimoCentavos,
    });
  }
}
