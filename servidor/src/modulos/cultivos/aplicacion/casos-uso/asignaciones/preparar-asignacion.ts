import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDeAsignacion } from '../../../dominio/asignacion.js';
import { AVISO_SIN_FACTURA } from '../../../dominio/avisos-de-asignacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { AsignacionInvalida, LineaNoAsignable } from '../../../dominio/errores-de-asignaciones.js';
import { fechaDeAsignacion, type FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import { exigirOrigenAsignable } from '../../../dominio/reglas-de-asignacion.js';
import type { AvisoDeAsignacion, SolicitudDeAsignacion, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type { OrigenLeido } from '../../puertos/asignaciones.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';
import { exigirAccesoAlOrigen, exigirCostos, type DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

/** Lo que sale de revisar una solicitud: los datos de la asignación y lo que hay que avisar. */
export interface AsignacionPreparada {
  datos: DatosDeAsignacion;
  /** El ciclo bloqueado; nulo si va a la bolsa común. */
  ciclo: Ciclo | null;
  avisos: AvisoDeAsignacion[];
}

type Piezas = Pick<DependenciasDeAsignaciones, 'ciclos' | 'origenes' | 'referencias' | 'fechas' | 'fechaDeInicio'>;

/** Revisa que se pueda asignar lo pedido y arma los datos: destino, origen bloqueado, reglas de §3.4 y fecha. */
export class PreparadorDeAsignacion {
  constructor(private readonly piezas: Piezas) {}

  /**
   * Orden: permisos, destino (con su ciclo bloqueado), rubro, origen (con su candado) y reglas de §3.4. Todo dentro de
   * la unidad de trabajo del caso de uso.
   * @throws SinPermisoDeCostos, SinPermisoDelOrigen, RequiereLibroDeCompras o RequiereBancos si falta acceso.
   * @throws RecursoNoEncontrado si el ciclo, la localidad, el rubro o el origen no existen o el operador no los ve.
   * @throws AsignacionInvalida, LineaNoAsignable o las reglas de `exigirOrigenAsignable`.
   */
  async preparar(
    operador: Operador,
    entrada: { solicitud: SolicitudDeAsignacion; vista: VistaDeAsignaciones },
  ): Promise<AsignacionPreparada> {
    const { solicitud, vista } = entrada;
    exigirCostos(vista);
    exigirAccesoAlOrigen(vista, solicitud.origen);
    const { ciclo, localidadId } = await this.destino(solicitud);
    await this.exigirRubro(solicitud.rubroId);
    const origen = await this.origenBloqueado(solicitud);
    const montoCentavos = aCentavos(solicitud.monto);
    await this.exigirReglas(origen, { localidadId, montoCentavos });
    const fecha = await this.fecha(operador, { origen, ciclo });
    await this.exigirDespuesDelInicio(operador, fecha.fecha);
    return {
      datos: this.datos({ solicitud, origen, localidadId, fecha, montoCentavos }),
      ciclo,
      avisos: avisosDe(origen, fecha),
    };
  }

  /** El ciclo (abierto y bloqueado) o la bolsa común de una localidad que el operador ve. */
  private async destino(solicitud: SolicitudDeAsignacion): Promise<{ ciclo: Ciclo | null; localidadId: string }> {
    if (solicitud.cicloId) {
      const ciclo = await cicloAbiertoParaLabores(this.piezas.ciclos, solicitud.cicloId);
      return { ciclo, localidadId: ciclo.instantanea().localidadId };
    }
    if (!solicitud.localidadId) throw new AsignacionInvalida('Indique el ciclo o la localidad de la bolsa común.');
    if (!(await this.piezas.referencias.localidadVisible(solicitud.localidadId)))
      throw new RecursoNoEncontrado('La localidad');
    return { ciclo: null, localidadId: solicitud.localidadId };
  }

  private async exigirRubro(rubroId: string): Promise<void> {
    if (!(await this.piezas.referencias.rubroActivo(rubroId))) throw new RecursoNoEncontrado('El rubro');
  }

  /** Bloquea primero y lee después: lo que se lee ya no cambia hasta que termina la transacción. */
  private async origenBloqueado({ origen, origenId }: SolicitudDeAsignacion): Promise<OrigenLeido> {
    await this.piezas.origenes.bloquear(origen, origenId);
    const leido = await this.piezas.origenes.leer(origen, origenId);
    if (!leido) throw new RecursoNoEncontrado(origen === 'linea_de_compra' ? 'La línea de la compra' : 'El movimiento');
    if (leido.noAsignableMotivo) throw new LineaNoAsignable(leido.noAsignableMotivo);
    return leido;
  }

  private async exigirReglas(origen: OrigenLeido, destino: { localidadId: string; montoCentavos: number }) {
    const asignado = await this.piezas.origenes.asignadoVigente(origen.origen, origen.id);
    exigirOrigenAsignable(
      {
        disponibleCentavos: origen.costoCentavos - asignado,
        localidadId: origen.localidadId,
        conceptoNoAsignable: origen.conceptoNoAsignable,
        pagaJornales: origen.pagaJornales,
      },
      destino,
    );
  }

  /** Un costo anterior a la fecha de inicio de la empresa contaría dos veces: el saldo inicial del ciclo ya lo cubre. */
  private async exigirDespuesDelInicio(operador: Operador, fecha: string): Promise<void> {
    const inicio = await this.piezas.fechaDeInicio.obtener(operador);
    if (inicio !== null && fecha < inicio)
      throw new AsignacionInvalida(
        `El costo no puede ser anterior a la fecha de inicio de la empresa (${inicio}): el saldo inicial ya lo cubre.`,
      );
  }

  private async fecha(operador: Operador, entrada: { origen: OrigenLeido; ciclo: Ciclo | null }) {
    const { origen, ciclo } = entrada;
    const cierreDelCiclo = ciclo?.instantanea().fechaDeCierre ?? null;
    const abierto = await this.piezas.fechas.primerDiaAbierto(operador, origen.fecha);
    return fechaDeAsignacion({ fechaDelOrigen: origen.fecha, cierreDelCiclo, primerDiaAbierto: abierto });
  }

  private datos(entrada: {
    solicitud: SolicitudDeAsignacion;
    origen: OrigenLeido;
    localidadId: string;
    fecha: FechaDeAsignacion;
    montoCentavos: number;
  }): DatosDeAsignacion {
    const { solicitud, origen, localidadId, fecha, montoCentavos } = entrada;
    const deLinea = origen.origen === 'linea_de_compra';
    return {
      fecha: fecha.fecha,
      fechaDelOrigen: origen.fecha,
      localidadId,
      cicloId: solicitud.cicloId,
      rubroId: solicitud.rubroId,
      origen: origen.origen,
      lineaDeDocumentoId: deLinea ? origen.id : null,
      documentoDeCompraId: deLinea ? origen.documentoId : null,
      movimientoBancarioId: deLinea ? null : origen.id,
      conceptoDeGastoId: deLinea ? origen.conceptoId : null,
      conceptoBancarioId: deLinea ? null : origen.conceptoId,
      montoCentavos,
      observaciones: solicitud.observaciones,
    };
  }
}

/** El corrimiento de fecha y, para un movimiento o un documento sin factura, el aviso fijo de deducibilidad. */
function avisosDe(origen: OrigenLeido, fecha: FechaDeAsignacion): AvisoDeAsignacion[] {
  const avisos: AvisoDeAsignacion[] = [];
  if (fecha.movidaAPeriodoAbierto && fecha.fechaOriginal) {
    avisos.push({
      codigo: 'fecha_movida_a_periodo_abierto',
      mensaje: `El período de la fecha ${fecha.fechaOriginal} ya está cerrado: la asignación quedó en el primer día abierto.`,
      fechaOriginal: fecha.fechaOriginal,
    });
  }
  if (origen.origen === 'movimiento_bancario' || origen.sinFactura)
    avisos.push({ codigo: 'costo_sin_factura', mensaje: AVISO_SIN_FACTURA });
  return avisos;
}
