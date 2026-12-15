import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DestinoDeControl } from '../../../dominio/control-lechero.js';
import { LecheEnRetiro } from '../../../dominio/errores-de-leche.js';
import { MotivoMuyCorto } from '../../../dominio/errores-de-traslados.js';
import type { ForzadoDeRetiro } from '../../dto/leche.dto.js';
import type { RetiroDeLecheVigenteDto } from '../../dto/aplicacion-sanitaria.dto.js';
import type { DependenciasDeControles } from './dependencias-de-leche.js';

const MOTIVO_MINIMO = 10;
const MOTIVO_MAXIMO = 300;

/** El retiro que se aceptó forzar y por qué: lo que queda en la auditoría `autorizar` (`diseno-ganaderia.md` §3.7). */
export interface AutorizacionDeRetiro {
  retiro: RetiroDeLecheVigenteDto;
  motivo: string;
}

/** Lo que se necesita saber del control para decidir sobre el retiro. */
export interface ControlParaAutorizar {
  hembraId: string;
  fecha: string;
  destino: DestinoDeControl;
  forzarRetiro: ForzadoDeRetiro | null;
}

/** El control que se guardó con el retiro forzado. */
export interface ControlAutorizado {
  controlId: string;
  hembraId: string;
}

/**
 * La leche de una hembra en retiro no se vende (G-14): el control con destino `venta` se rechaza, salvo que quien lo
 * registra traiga un motivo y tenga el permiso `ganaderia.retiros.forzar`. Los demás destinos (terneros, descarte) no
 * dependen del retiro.
 */
export class AutorizadorDeRetiroDeLeche {
  constructor(
    private readonly dependencias: Pick<DependenciasDeControles, 'aplicaciones' | 'permisos' | 'auditoria'>,
  ) {}

  /**
   * @returns la autorización si se forzó un retiro vigente; `null` si no había retiro que forzar.
   * @throws LecheEnRetiro si la hembra está en retiro, el destino es venta y no se pidió forzar.
   * @throws MotivoMuyCorto si el motivo no lleva de 10 a 300 caracteres.
   * @throws AccesoDenegado si se pidió forzar sin el permiso `ganaderia.retiros.forzar`.
   */
  async revisar(operador: Operador, control: ControlParaAutorizar): Promise<AutorizacionDeRetiro | null> {
    if (control.destino !== 'venta') return null;
    const retiro = await this.dependencias.aplicaciones.retiroDeLeche(control.hembraId, control.fecha);
    if (!retiro) return null;
    if (control.forzarRetiro === null)
      throw new LecheEnRetiro(
        `La hembra está en retiro de leche hasta el ${retiro.retiroDeLecheHasta} (${retiro.productoNombre}): su leche va a descarte.`,
        { retiroHasta: retiro.retiroDeLecheHasta },
      );
    const motivo = control.forzarRetiro.motivo.trim();
    if (motivo.length < MOTIVO_MINIMO || motivo.length > MOTIVO_MAXIMO)
      throw new MotivoMuyCorto(
        `El motivo para forzar el retiro lleva de ${MOTIVO_MINIMO} a ${MOTIVO_MAXIMO} caracteres.`,
      );
    if (!(await this.dependencias.permisos.tiene(operador, 'ganaderia.retiros.forzar')))
      throw new AccesoDenegado('No tiene permiso para vender leche de una hembra en retiro.');
    return { retiro, motivo };
  }

  /** Deja la autorización en la auditoría (`autorizar`, recurso permanente `ganaderia.retiros`), con quién la dio. */
  async registrar(operador: Operador, autorizacion: AutorizacionDeRetiro, control: ControlAutorizado): Promise<void> {
    const { retiro, motivo } = autorizacion;
    await this.dependencias.auditoria.registrar({
      recurso: 'ganaderia.retiros',
      registroId: control.controlId,
      accion: 'autorizar',
      anterior: {
        operacion: 'control_lechero',
        controlId: control.controlId,
        animalId: control.hembraId,
        productoId: retiro.productoId,
        aplicacionId: retiro.aplicacionId,
        retiroHasta: retiro.retiroDeLecheHasta,
        autorizadoPor: operador.usuarioId,
      },
      motivo,
    });
  }
}
