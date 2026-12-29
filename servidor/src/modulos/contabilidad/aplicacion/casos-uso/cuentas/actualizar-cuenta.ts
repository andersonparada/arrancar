import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Cuenta } from '../../../dominio/cuenta.js';
import { CuentaConEnlaces, CuentaConHijas, CuentaConMovimientos, CuentaInvalida } from '../../../dominio/errores.js';
import { datosDeCuenta } from '../../datos-de-cuenta.js';
import type { CuentaDto, SolicitudDeCuenta } from '../../dto/cuenta.dto.js';
import { exigirRubroCambiable } from './cambio-de-rubro.js';
import { ubicacionDeCuentaExistente, type DependenciasDeCuentas } from './dependencias-de-cuentas.js';

interface CambioDeCuenta {
  cuentaId: string;
  solicitud: SolicitudDeCuenta;
}

interface CambioHecho {
  anterior: CuentaDto;
  solicitud: SolicitudDeCuenta;
}

/** Naturaleza, tipo o dejar de ser de detalle: lo que decide dónde cae el saldo ya contabilizado. */
function cambiaLoContable(cuenta: Cuenta, solicitud: SolicitudDeCuenta): boolean {
  const cambiaNaturaleza = solicitud.naturaleza !== cuenta.instantanea().naturaleza;
  return solicitud.tipo !== cuenta.tipo || cambiaNaturaleza || (cuenta.esDeDetalle && !solicitud.esDeDetalle);
}

export class ActualizarCuenta {
  constructor(private readonly dependencias: DependenciasDeCuentas) {}

  /**
   * Inactivar o reactivar también pasa por aquí (`activo`) y queda en la auditoría.
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws CuentaInvalida si cambia el código o el tipo de una cuenta que ya tiene cuentas inferiores.
   * @throws CuentaConHijas si pasa a ser de detalle teniendo cuentas inferiores.
   * @throws CuentaConMovimientos si cambia de naturaleza, tipo o detalle teniendo líneas, o se inactiva con saldo.
   * @throws CuentaConRubroFijo si cambia el rubro de una cuenta enlazada a un rol que lo pide o con meses cerrados.
   * @throws CuentaConEnlaces si está enlazada a un rol y se inactiva o deja de ser de detalle.
   */
  ejecutar(operador: Operador, { cuentaId, solicitud }: CambioDeCuenta): Promise<CuentaDto> {
    const { unidadDeTrabajo, repositorio, consultas, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Cerrar un mes toma el mismo candado: el rubro no cambia mientras se cierra.
      await inicios.bloquearContabilizacion();
      const cuenta = await repositorio.buscarParaCambiar(Identificador.desde(cuentaId));
      if (!cuenta) throw new RecursoNoEncontrado('La cuenta');
      const anterior = await consultas.obtener(cuentaId);
      await this.exigirHijasCoherentes(cuenta, solicitud);
      await this.exigirSinEnlaces(cuenta, solicitud);
      await this.exigirSinMovimientos(cuenta, solicitud);
      if (solicitud.rubro !== anterior.rubro) await exigirRubroCambiable(repositorio, cuenta);
      cuenta.cambiarDatos(datosDeCuenta(solicitud), await ubicacionDeCuentaExistente(this.dependencias, cuenta));
      await repositorio.guardar(cuenta);
      await this.auditar({ anterior, solicitud });
      return consultas.obtener(cuentaId);
    });
  }

  private async auditar({ anterior, solicitud }: CambioHecho): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'contabilidad.cuentas', registroId: anterior.id, anterior };
    await auditarCambioDeEstado(auditoria, {
      ...entrada,
      activoAntes: anterior.activo,
      activoDespues: solicitud.activo,
    });
    if (solicitud.rubro !== anterior.rubro) await auditoria.registrar({ ...entrada, accion: 'corregir' });
  }

  /** Con líneas no cambia lo que decide en qué estado va su saldo; con saldo no se inactiva. */
  private async exigirSinMovimientos(cuenta: Cuenta, solicitud: SolicitudDeCuenta): Promise<void> {
    const { repositorio } = this.dependencias;
    const cambia = cambiaLoContable(cuenta, solicitud);
    if (cambia && (await repositorio.tieneLineas(cuenta.id)))
      throw new CuentaConMovimientos(
        'La cuenta tiene líneas de partidas: no cambia de naturaleza, tipo ni deja de ser de detalle.',
      );
    if (cuenta.activo && !solicitud.activo && (await repositorio.tieneSaldo(cuenta.id)))
      throw new CuentaConMovimientos('La cuenta tiene saldo: llévelo a cero antes de inactivarla.');
  }

  /** Una cuenta enlazada a un rol de sistema sigue siendo de detalle y activa. */
  private async exigirSinEnlaces(cuenta: Cuenta, solicitud: SolicitudDeCuenta): Promise<void> {
    const pierdeElDetalle = cuenta.esDeDetalle && !solicitud.esDeDetalle;
    const seInactiva = cuenta.activo && !solicitud.activo;
    if (!pierdeElDetalle && !seInactiva) return;
    if (await this.dependencias.repositorio.tieneEnlaces(cuenta.id)) throw new CuentaConEnlaces();
  }

  /** Con cuentas inferiores no se vuelve de detalle ni cambia de tipo (los hijos serían de otro). */
  private async exigirHijasCoherentes(cuenta: Cuenta, solicitud: SolicitudDeCuenta): Promise<void> {
    const vuelveADetalle = solicitud.esDeDetalle && !cuenta.esDeDetalle;
    const cambiaDeTipo = solicitud.tipo !== cuenta.tipo;
    if (!vuelveADetalle && !cambiaDeTipo) return;
    if (!(await this.dependencias.repositorio.tieneHijas(cuenta.id))) return;
    if (vuelveADetalle) throw new CuentaConHijas();
    throw new CuentaInvalida('No se cambia el tipo de una cuenta que tiene cuentas inferiores.');
  }
}
