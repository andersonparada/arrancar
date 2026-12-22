import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDeAsignacion } from '../../../dominio/asignacion.js';
import { AVISO_ORIGEN_ANTERIOR_AL_INICIO, AVISO_SIN_FACTURA } from '../../../dominio/avisos-de-asignacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { LineaNoAsignable } from '../../../dominio/errores-de-asignaciones.js';
import type { FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import { exigirOrigenAsignable } from '../../../dominio/reglas-de-asignacion.js';
import type { AvisoDeAsignacion, SolicitudDeAsignacion, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type { OrigenLeido } from '../../puertos/asignaciones.js';
import { DestinoDeAsignacion } from './destino-de-asignacion.js';
import { parteDelIva } from './parte-del-iva.js';
import { exigirAccesoAlOrigen, exigirCostos, type DependenciasDeAsignaciones } from './dependencias-de-asignaciones.js';

/** Lo que sale de revisar una solicitud: los datos de la asignación y lo que hay que avisar. */
export interface AsignacionPreparada {
  datos: DatosDeAsignacion;
  /** El ciclo bloqueado; nulo si va a la bolsa común. */
  ciclo: Ciclo | null;
  avisos: AvisoDeAsignacion[];
}

type Piezas = Pick<
  DependenciasDeAsignaciones,
  'ciclos' | 'origenes' | 'referencias' | 'fechas' | 'fechaDeInicio' | 'fechaDeInicioContable' | 'configuracionDeAvisos'
>;

/** Revisa que se pueda asignar lo pedido y arma los datos: destino, origen bloqueado, reglas de §3.4 y fecha. */
export class PreparadorDeAsignacion {
  private readonly destino: DestinoDeAsignacion;

  constructor(private readonly piezas: Piezas) {
    this.destino = new DestinoDeAsignacion(piezas);
  }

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
    const { ciclo, localidadId } = await this.destino.destino(solicitud);
    await this.destino.exigirRubro(solicitud.rubroId);
    const origen = await this.origenBloqueado(solicitud);
    const montoCentavos = aCentavos(solicitud.monto);
    const disponibleCentavos = await this.exigirReglas(origen, { localidadId, montoCentavos });
    ciclo?.exigirHechoAnteriorAlOcupanteNuevo(origen.fecha);
    const fecha = await this.destino.fecha(operador, { fechaDelOrigen: origen.fecha, ciclo });
    await this.destino.exigirDespuesDelInicio(operador, fecha.fecha);
    return {
      datos: this.datos({
        ...{ solicitud, origen, localidadId, fecha, montoCentavos },
        ivaNoAcreditableCentavos: await this.ivaDeLaParte(origen, { montoCentavos, disponibleCentavos }),
      }),
      ciclo,
      avisos: [...avisosDe(origen, fecha), ...(await this.avisoDelInicioContable(operador, origen.fecha))],
    };
  }

  /** No bloquea ni se guarda: avisa si el documento de origen es anterior al inicio de la contabilidad y la empresa no lo apagó. */
  private async avisoDelInicioContable(operador: Operador, fechaDelOrigen: string): Promise<AvisoDeAsignacion[]> {
    const { configuracionDeAvisos, fechaDeInicioContable } = this.piezas;
    if (!(await configuracionDeAvisos.avisarOrigenAnteriorAlInicio(operador))) return [];
    const inicio = await fechaDeInicioContable.obtener(operador);
    if (inicio === null || fechaDelOrigen >= inicio) return [];
    return [
      { codigo: 'origen_anterior_al_inicio', mensaje: AVISO_ORIGEN_ANTERIOR_AL_INICIO, fechaOriginal: fechaDelOrigen },
    ];
  }

  /** Bloquea primero y lee después: lo que se lee ya no cambia hasta que termina la transacción. */
  private async origenBloqueado({ origen, origenId }: SolicitudDeAsignacion): Promise<OrigenLeido> {
    await this.piezas.origenes.bloquear(origen, origenId);
    const leido = await this.piezas.origenes.leer(origen, origenId);
    if (!leido) throw new RecursoNoEncontrado(origen === 'linea_de_compra' ? 'La línea de la compra' : 'El movimiento');
    if (leido.noAsignableMotivo) throw new LineaNoAsignable(leido.noAsignableMotivo);
    return leido;
  }

  /** El IVA de lo que se asigna; el ya asignado solo se consulta si la línea trae IVA no acreditable. */
  private async ivaDeLaParte(
    origen: OrigenLeido,
    parte: { montoCentavos: number; disponibleCentavos: number },
  ): Promise<number> {
    if (origen.ivaNoAcreditableCentavos <= 0) return 0;
    const yaAsignado = await this.piezas.origenes.ivaAsignadoVigente(origen.id);
    const pendiente = Math.max(origen.ivaNoAcreditableCentavos - yaAsignado, 0);
    return parteDelIva(origen, parte.montoCentavos, {
      pendienteCentavos: pendiente,
      completa: parte.montoCentavos === parte.disponibleCentavos,
    });
  }

  /** @returns lo que quedaba por asignar del origen antes de esta asignación. */
  private async exigirReglas(origen: OrigenLeido, destino: { localidadId: string; montoCentavos: number }) {
    const asignado = await this.piezas.origenes.asignadoVigente(origen.origen, origen.id);
    const disponibleCentavos = origen.costoCentavos - asignado;
    exigirOrigenAsignable(
      {
        disponibleCentavos,
        localidadId: origen.localidadId,
        conceptoNoAsignable: origen.conceptoNoAsignable,
        pagaJornales: origen.pagaJornales,
      },
      destino,
    );
    return disponibleCentavos;
  }

  private datos(entrada: {
    solicitud: SolicitudDeAsignacion;
    origen: OrigenLeido;
    localidadId: string;
    fecha: FechaDeAsignacion;
    montoCentavos: number;
    ivaNoAcreditableCentavos: number;
  }): DatosDeAsignacion {
    const { solicitud, origen, localidadId, fecha, montoCentavos, ivaNoAcreditableCentavos } = entrada;
    const deLinea = origen.origen === 'linea_de_compra';
    const { cicloId, rubroId, observaciones } = solicitud;
    return {
      ...{ fecha: fecha.fecha, fechaDelOrigen: origen.fecha, localidadId, cicloId, rubroId, origen: origen.origen },
      lineaDeDocumentoId: deLinea ? origen.id : null,
      documentoDeCompraId: deLinea ? origen.documentoId : null,
      movimientoBancarioId: deLinea ? null : origen.id,
      conceptoDeGastoId: deLinea ? origen.conceptoId : null,
      conceptoBancarioId: deLinea ? null : origen.conceptoId,
      ...{ montoCentavos, observaciones, renta: null },
      ivaNoAcreditableCentavos,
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
