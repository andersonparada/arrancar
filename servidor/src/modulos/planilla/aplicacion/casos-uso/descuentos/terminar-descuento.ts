import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import {
  anteriorConSaldoCondonado,
  causaDelCierreManual,
  exigirCondonacionPermitida,
  saldoCondonado,
} from './condonacion.js';
import { publicarAnticipoAnulado, type DependenciasDeEventosDeAnticipos } from './eventos-de-anticipos.js';
import {
  descuentoBloqueado,
  exigirPermisosDeCierre,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/** Lo que terminar un descuento necesita además de lo común: la separación de funciones y los eventos de la condonación. */
export type DependenciasDeCierreDeDescuentos = DependenciasDeDescuentos &
  DependenciasDeEventosDeAnticipos & { politicas: PoliticasDeAnticipos; reloj: Reloj };

type Datos = { descuentoId: string; motivo: string; vista: VistaDeDescuentos };

export class TerminarDescuento {
  constructor(private readonly dependencias: DependenciasDeCierreDeDescuentos) {}

  /**
   * Deja de descontar un descuento vigente sin borrar lo ya descontado (se pagó por otro medio, el juzgado levantó el
   * embargo…). Queda en la auditoría como `cerrar` con su motivo. Si es un anticipo o una deuda con el patrono con saldo,
   * lo condona: pide `planilla.anticipos.condonar` y la auditoría lleva el saldo condonado (§31.3); un anticipo condonado
   * publica `planilla.anticipo_anulado` (tipo `condonacion`), que Contabilidad deja pendiente de tratamiento (§34).
   * @throws DescuentoInvalido si falta el motivo; MontosSinPermiso; CondonarSinPermiso; QuienRegistroOPagoNoCondona;
   *   DescuentoNoVigente o RecursoNoEncontrado (también si es un embargo y no ve embargos).
   */
  ejecutar(operador: Operador, datos: Datos) {
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new DescuentoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descuentos, consultas, auditoria } = this.dependencias;
      const descuento = await descuentoBloqueado(descuentos, datos.descuentoId);
      const antes = await consultas.obtener(datos.descuentoId);
      exigirPermisosDeCierre(datos.vista, antes, false);
      descuento.terminar(motivo, { causa: causaDelCierreManual(antes), abonoId: null });
      const advertencias = await this.revisarCondonacion(operador, { antes, vista: datos.vista });
      await descuentos.guardar(descuento);
      if (advertencias.length > 0 && antes.clase === 'anticipo') await this.informarLaCondonacion(operador, antes);
      const anterior = anteriorConSaldoCondonado(antes);
      const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: datos.descuentoId, accion: 'cerrar' as const };
      await auditoria.registrar({ ...entrada, anterior, motivo });
      const terminado = await consultas.obtener(datos.descuentoId);
      return { ...proyectarDescuento(terminado, datos.vista), advertencias };
    });
  }

  /** Cerrar un anticipo con saldo es condonarlo: Contabilidad lo recibe como un hecho pendiente de tratamiento. */
  private async informarLaCondonacion(operador: Operador, antes: DescuentoDto): Promise<void> {
    const fechaDeAnulacion = await this.dependencias.reloj.hoy(operador);
    const anulacion = { fechaDeAnulacion, tipo: 'condonacion' as const, saldoCondonadoCentavos: saldoCondonado(antes) };
    await publicarAnticipoAnulado(this.dependencias, { operador, antes, anulacion });
  }

  private revisarCondonacion(operador: Operador, datos: { antes: DescuentoDto; vista: VistaDeDescuentos }) {
    const { politicas } = this.dependencias;
    return exigirCondonacionPermitida({
      descuento: datos.antes,
      vista: datos.vista,
      usuarioId: operador.usuarioId,
      separacion: () => politicas.separacionDeFunciones(operador),
    });
  }
}
