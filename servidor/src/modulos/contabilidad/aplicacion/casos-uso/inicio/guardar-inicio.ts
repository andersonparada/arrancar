import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AperturaSinEnlace, InicioConPartidas, MascaraConCuentas } from '../../../dominio/errores.js';
import { InicioContable } from '../../../dominio/inicio.js';
import { MascaraDeCuentas } from '../../../dominio/mascara-de-cuentas.js';
import { exigirMotivoParaArmar } from '../apertura/exigir-motivo-para-armar.js';
import type { InicioDto, SolicitudDeInicio } from '../../dto/inicio.dto.js';
import type { EstadoDeLaCarga } from '../../puertos/carga-inicial.js';
import { exigirFechaSegunLaCarga, inicioADto, type DependenciasDeInicio } from './dependencias-de-inicio.js';

/** La fecha y el caso solo se validan contra la carga al crear o cuando cambian: los firmantes se cambian siempre. */
function cambiaElInicio(inicio: InicioContable, solicitud: SolicitudDeInicio): boolean {
  const { fecha, caso } = inicio.instantanea();
  return fecha !== solicitud.fecha || caso !== solicitud.caso;
}

const MOTIVO_DEL_CAMBIO = 'Cambió la fecha o el caso del inicio de la contabilidad';

/** Lo que se sabe al guardar: la solicitud y, si la fecha o el caso se validaron contra la carga, cómo está la carga. */
interface Guardado {
  solicitud: SolicitudDeInicio;
  carga: EstadoDeLaCarga | null;
}

/** El motivo es de la operación y no un dato del inicio. */
const datosDelInicio = ({ motivo: _motivo, ...datos }: SolicitudDeInicio) => datos;

export class GuardarInicio {
  constructor(private readonly dependencias: DependenciasDeInicio) {}

  /**
   * Inicia la contabilidad de la empresa o cambia sus datos (fecha, firmantes, plantilla). Con la carga inicial ya
   * cerrada arma las aperturas de los módulos (caso b, o caso a que se inicia tras cerrar); si el inicio cambia de
   * fecha o de caso, cancela las aperturas armadas, vuelve a `pendiente` los hechos que habían quedado fuera y arma de
   * nuevo. Cambiar la fecha o el caso deja constancia en la auditoría.
   * @throws InicioInvalido, MascaraInvalida o CargaInicialAbierta si no cumple las reglas.
   * @throws MascaraConCuentas si cambia la máscara y la empresa ya tiene cuentas.
   * @throws InicioConPartidas si cambia la fecha o el caso y ya hay partidas contabilizadas (sin contar las aperturas de módulos).
   * @throws PeriodoContableCerrado y los errores de `ArmarAperturas` y `CancelarAperturas`, salvo la falta de enlaces.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeInicio): Promise<InicioDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const actual = await repositorio.obtener('exclusivo');
      const cambia = !actual || cambiaElInicio(actual, solicitud);
      if (actual && cambia) await this.exigirSinPartidas();
      const carga = cambia ? await exigirFechaSegunLaCarga(this.dependencias.cargaInicial, operador, solicitud) : null;
      if (!actual) return this.iniciar(operador, { solicitud, carga });
      return this.cambiar(operador, actual, { solicitud, carga });
    });
  }

  private async exigirSinPartidas(): Promise<void> {
    if (await this.dependencias.repositorio.hayPartidasContabilizadas()) throw new InicioConPartidas();
  }

  private async iniciar(operador: Operador, { solicitud, carga }: Guardado): Promise<InicioDto> {
    const inicio = InicioContable.crear(Identificador.desde(operador.empresaId), datosDelInicio(solicitud));
    await this.dependencias.repositorio.agregar(inicio);
    await this.dependencias.marco.ejecutar(operador, Number(solicitud.fecha.slice(0, 4)));
    if (carga?.cerrada) await this.armarSiSePuede(operador, inicio);
    return inicioADto(inicio);
  }

  /**
   * Arma las aperturas si ya hay con qué (los enlaces); si no, el inicio queda guardado sin ellas, porque las cuentas y los
   * enlaces solo se pueden crear después de iniciar. Se arman luego con `ArmarAperturasDelInicio`. Lo demás se propaga.
   */
  private async armarSiSePuede(operador: Operador, inicio: InicioContable): Promise<void> {
    const { unidadDeTrabajo, aperturas } = this.dependencias;
    try {
      await unidadDeTrabajo.aislar(() => aperturas.armar.ejecutar(operador, inicio));
    } catch (error) {
      if (!(error instanceof AperturaSinEnlace)) throw error;
    }
  }

  private async cambiar(operador: Operador, inicio: InicioContable, guardado: Guardado): Promise<InicioDto> {
    const { repositorio, cuentas, aperturas } = this.dependencias;
    const { solicitud, carga } = guardado;
    const anterior = inicioADto(inicio);
    if (MascaraDeCuentas.desde(solicitud.mascara).texto !== anterior.mascara && (await cuentas.hayCuentas()))
      throw new MascaraConCuentas();
    if (carga?.cerrada) await exigirMotivoParaArmar(this.dependencias, { inicio, motivo: solicitud.motivo });
    if (carga && inicio.tieneLaAperturaArmada)
      await aperturas.cancelar.ejecutar(operador, { inicio, motivo: MOTIVO_DEL_CAMBIO, fechaNueva: solicitud.fecha });
    inicio.cambiarDatos(datosDelInicio(solicitud));
    await repositorio.guardar(inicio);
    if (carga) await this.rehacerDesdeElCambio(operador, { inicio, anterior, carga });
    return inicioADto(inicio);
  }

  /** Cambió qué se contabiliza: lo que había quedado fuera se vuelve a evaluar, se arma de nuevo y queda el rastro. */
  private async rehacerDesdeElCambio(
    operador: Operador,
    { inicio, anterior, carga }: { inicio: InicioContable; anterior: InicioDto; carga: EstadoDeLaCarga },
  ): Promise<void> {
    await this.dependencias.hechos.reabrirLosSinPartida();
    if (carga.cerrada) await this.armarSiSePuede(operador, inicio);
    await this.auditarElCambio(inicio, anterior);
  }

  private auditarElCambio(inicio: InicioContable, anterior: InicioDto): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'contabilidad.inicio',
      registroId: inicio.instantanea().empresaId.valor,
      accion: 'corregir',
      anterior,
    });
  }
}
