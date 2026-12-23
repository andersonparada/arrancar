import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import { anteriorConSaldoCondonado, causaDelCierreManual, exigirCondonacionPermitida } from './condonacion.js';
import { registrarCondonacion, type DependenciasDeCondonacion } from './registrar-condonacion.js';
import { dejarRastroDelConflicto } from './rastro-del-conflicto.js';
import { revisarReintegroAlTerminar } from './reintegro-pendiente.js';
import {
  descuentoBloqueado,
  exigirPermisosDeCierre,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/** Lo que terminar un descuento necesita además de lo común: la separación de funciones y el registro de la condonación. */
export type DependenciasDeCierreDeDescuentos = DependenciasDeDescuentos &
  DependenciasDeCondonacion & { politicas: PoliticasDeAnticipos };

type Datos = { descuentoId: string; motivo: string; vista: VistaDeDescuentos };

export class TerminarDescuento {
  constructor(private readonly dependencias: DependenciasDeCierreDeDescuentos) {}

  /**
   * Deja de descontar un descuento vigente sin borrar lo ya descontado (se pagó por otro medio, el juzgado levantó el
   * embargo…). Queda en la auditoría como `cerrar` con su motivo. Si es un anticipo o una deuda con el patrono con saldo,
   * lo condona: pide `planilla.anticipos.condonar`, la auditoría lleva el saldo condonado (§31.3) y queda registrada la
   * condonación con su tratamiento (`registrarCondonacion`, §37.15).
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
      const pendiente = revisarReintegroAlTerminar(antes, datos.vista);
      descuento.terminar(motivo, { causa: causaDelCierreManual(antes), abonoId: null });
      const condonacion = await this.revisarCondonacion(operador, { antes, vista: datos.vista });
      const advertencias = [...pendiente, ...condonacion];
      await descuentos.guardar(descuento);
      const rastro = { operador, descuentoId: datos.descuentoId, motivo, advertencias: condonacion };
      await dejarRastroDelConflicto(auditoria, rastro);
      if (condonacion.length > 0) {
        await registrarCondonacion(this.dependencias, { operador, antes, motivo, origen: 'terminar' });
      }
      const anterior = anteriorConSaldoCondonado(antes);
      const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: datos.descuentoId, accion: 'cerrar' as const };
      await auditoria.registrar({ ...entrada, anterior, motivo });
      const terminado = await consultas.obtener(datos.descuentoId);
      return { ...proyectarDescuento(terminado, datos.vista), advertencias };
    });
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
