import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esEmbargo, type CierreDelDescuento } from '../../../dominio/datos-de-descuento.js';
import { ReintegroPorPagarPendiente } from '../../../dominio/errores-de-reintegro-pendiente.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { anteriorConSaldoCondonado, causaDelCierreManual, exigirCondonacionPermitida } from './condonacion.js';
import { registrarCondonacion, type DependenciasDeCondonacion } from './registrar-condonacion.js';
import { cierrePorAutorizar, type DependenciasDeCierrePorAutorizar } from './cierre-por-autorizar.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { dejarRastroDelConflicto } from './rastro-del-conflicto.js';
import { hayReintegroPorPagar, revisarReintegroAlTerminar } from './reintegro-pendiente.js';
import {
  descuentoBloqueado,
  exigirPermisosDeCierre,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/** Cómo queda el cierre: con la resolución que lo ordena o, por error de registro, sin ninguna. */
function cierreAMano(antes: DescuentoDto, { resolucionId, porErrorDeRegistro }: Datos): CierreDelDescuento {
  const deEmbargo = esEmbargo(antes.clase);
  if (!porErrorDeRegistro) {
    return { causa: causaDelCierreManual(antes), abonoId: null, resolucionId: deEmbargo ? resolucionId : null };
  }
  if (!deEmbargo) throw new DescuentoInvalido('Terminar por error de registro es solo para un embargo.');
  if (resolucionId) throw new DescuentoInvalido('Por error de registro no se elige ninguna resolución.');
  // Ninguna planilla debe quedar detenida por un reintegro de una orden que nunca debió existir.
  if (hayReintegroPorPagar(antes)) throw new ReintegroPorPagarPendiente();
  return { causa: 'error_de_registro', abonoId: null };
}

/** Lo que terminar un descuento necesita además de lo común: la separación de funciones y el registro de la condonación. */
export type DependenciasDeCierreDeDescuentos = DependenciasDeDescuentos &
  DependenciasDeCondonacion &
  DependenciasDeCierrePorAutorizar & { politicas: PoliticasDeAnticipos };

type Datos = {
  descuentoId: string;
  motivo: string;
  /** La resolución que ordena terminar un embargo; sin ella no se termina. */
  resolucionId?: string | null | undefined;
  /** El embargo está mal registrado (persona equivocada o repetido): se pide terminarlo sin resolución. */
  porErrorDeRegistro?: boolean | undefined;
  vista: VistaDeDescuentos;
};

export class TerminarDescuento {
  constructor(private readonly dependencias: DependenciasDeCierreDeDescuentos) {}

  /**
   * Deja de descontar un descuento vigente sin borrar lo ya descontado (se pagó por otro medio, el juzgado levantó el
   * embargo…). Queda en la auditoría como `cerrar` con su motivo. Si es un anticipo o una deuda con el patrono con saldo,
   * lo condona: pide `planilla.anticipos.condonar`, la auditoría lleva el saldo condonado (§31.3) y queda registrada la
   * condonación con su tratamiento (`registrarCondonacion`, §37.15). Un embargo con otra orden vigente o dinero sin
   * entregar no se termina aquí: queda solicitado, con su resolución, para que otra persona lo autorice (PL-EMB, §43.6).
   * @throws DescuentoInvalido si falta el motivo; MontosSinPermiso; CondonarSinPermiso; QuienRegistroOPagoNoCondona;
   *   ResolucionRequerida, SolicitudYaPendiente, DescuentoNoVigente o RecursoNoEncontrado (también si es un embargo y no
   *   ve embargos).
   */
  ejecutar(operador: Operador, datos: Datos) {
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new DescuentoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.terminar(operador, { ...datos, motivo }));
  }

  private async terminar(operador: Operador, datos: Datos) {
    const { descuentos, consultas, solicitudes } = this.dependencias;
    const { descuentoId, motivo, vista, resolucionId } = datos;
    await solicitudes.reglas.bloquear(descuentoId);
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    exigirPermisosDeCierre(vista, antes, false);
    const pendiente = revisarReintegroAlTerminar(antes, vista);
    const cierre = cierreAMano(antes, datos);
    descuento.terminar(motivo, cierre);
    const porAutorizar = await cierrePorAutorizar(this.dependencias, { operador, descuento, motivo, resolucionId });
    if (porAutorizar.length > 0) return { ...proyectarDescuento(antes, vista), advertencias: porAutorizar };
    const condonacion = await this.revisarCondonacion(operador, { antes, vista });
    await descuentos.guardar(descuento);
    await this.dejarRastro(operador, { antes, motivo, condonacion });
    const terminado = await consultas.obtener(descuentoId);
    return { ...proyectarDescuento(terminado, vista), advertencias: [...pendiente, ...condonacion] };
  }

  /** El conflicto, la condonación si la hay y la entrada `cerrar` con el saldo condonado. */
  private async dejarRastro(
    operador: Operador,
    { antes, motivo, condonacion }: { antes: DescuentoDto; motivo: string; condonacion: AvisoDePago[] },
  ): Promise<void> {
    const { auditoria } = this.dependencias;
    const rastro = { operador, descuentoId: antes.id, motivo, advertencias: condonacion };
    await dejarRastroDelConflicto(auditoria, rastro);
    if (condonacion.length > 0) {
      await registrarCondonacion(this.dependencias, { operador, antes, motivo, origen: 'terminar' });
    }
    const anterior = anteriorConSaldoCondonado(antes);
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: antes.id, accion: 'cerrar' as const };
    await auditoria.registrar({ ...entrada, anterior, motivo });
  }

  private revisarCondonacion(operador: Operador, datos: { antes: DescuentoDto; vista: VistaDeDescuentos }) {
    const { politicas } = this.dependencias;
    return exigirCondonacionPermitida({
      descuento: datos.antes,
      vista: datos.vista,
      usuarioId: operador.usuarioId,
      separacion: () => politicas.separacionDeFunciones(operador),
      tratamiento: (porDanos) => politicas.tratamientoDeCondonacion(operador, porDanos),
    });
  }
}
