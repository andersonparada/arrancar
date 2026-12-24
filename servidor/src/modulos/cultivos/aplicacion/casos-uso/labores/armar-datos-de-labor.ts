import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  exigirFechaDeLabor,
  mediosDe,
  type DatosDeLabor,
  type DatosDeMaquina,
  type DatosDeTrabajador,
} from '../../../dominio/datos-de-labor.js';
import {
  BonificacionNoConfigurada,
  FechaDeLaborInvalida,
  LaborInvalida,
  TarifaNoConfigurada,
  TarifaSinPermiso,
} from '../../../dominio/errores-de-labores.js';
import type { SolicitudDeLabor, SolicitudDeTrabajador, VistaDeCostos } from '../../dto/labor.dto.js';
import type { ParametrosDeJornalesDeLaEmpresa, ReferenciasDeLabores } from '../../puertos/labores.js';
import type { ConfiguracionDeJornales, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

/** Lo que el armado entrega: los datos de la labor y lo que hace falta para auditar la tarifa. */
export interface LaborArmada {
  datos: DatosDeLabor;
  parametros: ParametrosDeJornalesDeLaEmpresa;
  /** La tarifa la escribió el usuario, en vez de tomarla de la configuración. */
  tarifaEscrita: boolean;
}

interface Entrada {
  operador: Operador;
  ciclo: Ciclo;
  solicitud: SolicitudDeLabor;
  vista: VistaDeCostos;
  hoy: string;
}

/** Quién fija la tarifa: solo quien ve costos y puede cambiarla; a los demás nunca se les ignora en silencio. */
function tarifaDe(
  { solicitud, vista }: Pick<Entrada, 'solicitud' | 'vista'>,
  parametros: ParametrosDeJornalesDeLaEmpresa,
  medios: number,
): number | null {
  if (solicitud.tarifa !== null && !(vista.verCostos && vista.puedeCambiarTarifa)) throw new TarifaSinPermiso();
  if (medios === 0) return null;
  const tarifa = solicitud.tarifa !== null ? aCentavos(solicitud.tarifa) : parametros.tarifaCentavos;
  if (tarifa === null) throw new TarifaNoConfigurada();
  return tarifa;
}

/** La bonificación de la empresa; hace falta si algún factor de la carga es mayor que 0. */
function bonificacionDe(parametros: ParametrosDeJornalesDeLaEmpresa): number {
  const hayCarga = parametros.factorDePrestaciones > 0 || parametros.factorDeCuotasPatronales > 0;
  if (hayCarga && parametros.bonificacionCentavos === null) throw new BonificacionNoConfigurada();
  return parametros.bonificacionCentavos ?? 0;
}

function centesimasDe(texto: string | null): number | null {
  return texto === null ? null : aCentavos(texto);
}

/** Arma los datos de la labor a partir de lo que se escribió y de lo que la empresa configuró (§3.9, §22.1). */
export class ArmadorDeDatosDeLabor {
  constructor(
    private readonly puertos: {
      referencias: ReferenciasDeLabores;
      configuracion: ConfiguracionDeJornales;
      fechaDeInicio: FechaDeInicioDeLaEmpresa;
    },
  ) {}

  /**
   * @throws FechaDeLaborInvalida, JornalesNoSonMedios, TarifaSinPermiso, TarifaNoConfigurada o BonificacionNoConfigurada.
   * @throws RecursoNoEncontrado si la parcela, el tipo de labor, el rubro, el jornalero o la máquina no existen.
   * @throws LaborInvalida si algo no cumple las reglas.
   */
  async armar(entrada: Entrada): Promise<LaborArmada> {
    const { operador, ciclo, solicitud, hoy } = entrada;
    const propiedades = ciclo.instantanea();
    exigirFechaDeLabor(solicitud.fecha, { hoy, siembraPlaneada: propiedades.fechaDeSiembraPlaneada });
    await this.exigirDespuesDelInicio(operador, solicitud.fecha);
    this.exigirParcelaDelCiclo(propiedades.parcelas, solicitud.parcelaId);
    const parametros = await this.puertos.configuracion.obtener(operador);
    const medios = mediosDe(solicitud.jornales, 'Jornales');
    const trabajadores = await this.trabajadores(solicitud.trabajadores);
    const datos: DatosDeLabor = {
      ...this.datosDelLugar(ciclo, solicitud),
      rubroId: await this.rubroDe(solicitud),
      medios,
      mediosConIgss: this.mediosConIgss(solicitud, trabajadores),
      tarifaCentavos: tarifaDe(entrada, parametros, medios),
      bonificacionCentavos: bonificacionDe(parametros),
      factorDePrestaciones: parametros.factorDePrestaciones,
      factorDeCuotasPatronales: parametros.factorDeCuotasPatronales,
      trabajadores,
      maquina: await this.maquina(solicitud),
      areaTrabajadaCentesimas: centesimasDe(solicitud.areaTrabajadaM2),
      observaciones: solicitud.observaciones,
    };
    return { datos, parametros, tarifaEscrita: solicitud.tarifa !== null };
  }

  /** Dónde y cuándo fue: ciclo, localidad, parcela, fecha y tipo de labor. */
  private datosDelLugar(ciclo: Ciclo, solicitud: SolicitudDeLabor) {
    return {
      cicloId: ciclo.id.valor,
      localidadId: ciclo.instantanea().localidadId,
      parcelaId: solicitud.parcelaId,
      fecha: solicitud.fecha,
      tipoDeLaborId: solicitud.tipoDeLaborId,
    };
  }

  /** Una labor anterior a la fecha de inicio de la empresa contaría dos veces: el saldo inicial ya cubre ese periodo. */
  private async exigirDespuesDelInicio(operador: Operador, fecha: string): Promise<void> {
    const inicio = await this.puertos.fechaDeInicio.obtener(operador);
    if (inicio !== null && fecha < inicio)
      throw new FechaDeLaborInvalida(`La labor no puede ser anterior a la fecha de inicio de la empresa (${inicio}).`);
  }

  private exigirParcelaDelCiclo(parcelas: ReadonlyArray<{ parcelaId: string }>, parcelaId: string | null): void {
    if (parcelaId !== null && !parcelas.some((parcela) => parcela.parcelaId === parcelaId))
      throw new LaborInvalida('La parcela no es del ciclo.');
  }

  /** El rubro escrito o, si no, el del tipo de labor; ambos deben existir y estar activos. */
  private async rubroDe(solicitud: SolicitudDeLabor): Promise<string> {
    const tipo = await this.puertos.referencias.tipoDeLabor(solicitud.tipoDeLaborId);
    if (!tipo) throw new RecursoNoEncontrado('El tipo de labor');
    if (!tipo.activo) throw new LaborInvalida('El tipo de labor está inactivo.');
    const rubroId = solicitud.rubroId ?? tipo.rubroId;
    if (!(await this.puertos.referencias.rubroActivo(rubroId)))
      throw new LaborInvalida('El rubro no existe o está inactivo.');
    return rubroId;
  }

  private mediosConIgss(solicitud: SolicitudDeLabor, trabajadores: readonly DatosDeTrabajador[]): number {
    if (solicitud.jornalesConIgss !== null) return mediosDe(solicitud.jornalesConIgss, 'Jornales en el IGSS');
    return trabajadores.filter((t) => t.afiliado).reduce((suma, t) => suma + t.medios, 0);
  }

  private trabajadores(escritos: readonly SolicitudDeTrabajador[]): Promise<DatosDeTrabajador[]> {
    return unoPorUno(escritos, (escrito) => this.trabajador(escrito));
  }

  private async trabajador(escrito: SolicitudDeTrabajador): Promise<DatosDeTrabajador> {
    const medios = mediosDe(escrito.jornales, 'Jornales del trabajador');
    if (escrito.jornaleroId === null) {
      if (!escrito.nombre) throw new LaborInvalida('Cada trabajador lleva un jornalero o un nombre.');
      return {
        jornaleroId: null,
        nombre: escrito.nombre,
        dpi: escrito.dpi,
        medios,
        afiliado: escrito.afiliadoIgss ?? false,
      };
    }
    const jornalero = await this.puertos.referencias.jornalero(escrito.jornaleroId);
    if (!jornalero) throw new RecursoNoEncontrado('El jornalero');
    if (!jornalero.activo) throw new LaborInvalida(`El jornalero ${jornalero.nombre} está inactivo.`);
    const { nombre, dpi, afiliadoIgss: afiliado } = jornalero;
    return { jornaleroId: escrito.jornaleroId, nombre, dpi, medios, afiliado };
  }

  /** La máquina y sus horas van juntas o no van. */
  private async maquina(solicitud: SolicitudDeLabor): Promise<DatosDeMaquina | null> {
    const { activoFijoId, horasDeMaquina } = solicitud;
    if (activoFijoId === null && horasDeMaquina === null) return null;
    if (activoFijoId === null || horasDeMaquina === null)
      throw new LaborInvalida('La máquina y sus horas se anotan juntas.');
    if (!(await this.puertos.referencias.activoFijoExiste(activoFijoId))) throw new RecursoNoEncontrado('La máquina');
    return { activoFijoId, horasCentesimas: aCentavos(horasDeMaquina) };
  }
}
