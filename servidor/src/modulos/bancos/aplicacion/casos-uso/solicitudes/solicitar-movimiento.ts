import type { AvisoDeBancos } from '../../../../core/contratos/bancos.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { deCentavos } from '../../../dominio/centavos.js';
import { Solicitud } from '../../../dominio/solicitud.js';
import { avisoDeAprobadoresInsuficientes } from '../../../textos-de-aprobaciones.js';
import { NoRequiereAprobacion } from '../../errores-de-aprobaciones.js';
import { CLAVE_DE_SOLICITUDES } from '../../numeracion-de-comprobantes.js';
import type { PedidoDeSolicitud, SolicitudDto } from '../../dto/solicitud.dto.js';
import type { SolicitudSolicitadaDto } from '../../dto/solicitud-detallada.dto.js';
import type { DependenciasDeSolicitudes } from './dependencias-de-solicitudes.js';
import { ValidadorDeSolicitud } from './validador-de-solicitud.js';

/**
 * Pide aprobar un cheque, una nota de débito o una transferencia que no se puede registrar directo. Congela cuántos
 * aprobadores pide y la suma que lo decidió (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §3.5).
 * Todavía no crea ningún movimiento: eso lo hace quien aprueba.
 */
export class SolicitarMovimiento {
  private readonly validador: ValidadorDeSolicitud;

  constructor(private readonly dependencias: DependenciasDeSolicitudes) {
    this.validador = new ValidadorDeSolicitud(dependencias);
  }

  /**
   * @throws NoRequiereAprobacion si el pago se puede registrar directo.
   * @throws RecursoNoEncontrado, ChequeraInactiva, CuentaBancariaInactiva o los errores del concepto y de la fecha
   *   que daría registrar el movimiento.
   */
  ejecutar(operador: Operador, pedido: PedidoDeSolicitud): Promise<SolicitudSolicitadaDto> {
    const { unidadDeTrabajo, repositorio, consultas, correlativos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { datos, pideElConcepto } = await this.validador.validar(operador, pedido);
      const decision = await this.dependencias.aprobaciones.evaluar(operador, { ...datos, pideElConcepto });
      if (decision.aprobadores === 0) throw new NoRequiereAprobacion();
      const { numero, anio } = await correlativos.siguiente(CLAVE_DE_SOLICITUDES, datos.fecha);
      const nivel = {
        aprobacionesRequeridas: decision.aprobadores,
        acumuladoAlSolicitar: deCentavos(decision.acumuladoCentavos),
        montoEnQuetzales: deCentavos(decision.montoEnQuetzalesCentavos),
        numero,
        anioDeNumero: anio,
      };
      const solicitud = Solicitud.crear(Identificador.desde<'Empresa'>(operador.empresaId), datos, nivel);
      await repositorio.agregar(solicitud);
      const creada = await consultas.obtener(solicitud.id.valor);
      return { ...creada, avisos: await this.avisos(operador, creada) };
    });
  }

  /** A-9: no bloquea; avisa si la solicitud pide más aprobadores de los que hay, sin contar al solicitante ni a soporte. */
  private async avisos(operador: Operador, creada: SolicitudDto): Promise<AvisoDeBancos[]> {
    const disponibles = await this.dependencias.aprobadores.contarQuePuedenAprobar(operador);
    if (disponibles >= creada.aprobacionesRequeridas) return [];
    return [
      {
        codigo: 'aprobadores_insuficientes',
        mensaje: avisoDeAprobadoresInsuficientes(creada.aprobacionesRequeridas, disponibles),
      },
    ];
  }
}
