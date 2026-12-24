import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { esAplicacionAutomatica, motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { AplicacionNoVigente, AplicacionAutomaticaNoSeQuita } from '../../../dominio/errores-de-aplicaciones.js';
import { dtoDeAplicacion } from '../../dto/aplicaciones.dto.js';
import type { AplicacionDeAbono } from '../../puertos/puertos-de-aplicaciones.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { documentoBloqueado } from '../../apoyo/documentos/dependencias-de-documentos.js';
import {
  RECURSO_DE_APLICACIONES,
  type DependenciasDeQuitar,
} from '../../apoyo/aplicaciones/dependencias-de-aplicaciones.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionParaQuitar {
  aplicacionId: string;
  motivo: string;
}

/**
 * Quita una aplicación de un abono: el monto vuelve al saldo libre del abono y a lo que debe el cargo (la aplicación no
 * se borra: queda no vigente). Bloquea el abono y luego el cargo, el mismo orden que al aplicar, y audita `quitar` con
 * la aplicación como estaba y el motivo, en la misma transacción. Si el cargo se queda sin movimientos, Libro de ventas
 * lo vuelve a tener como pendiente.
 */
export class QuitarAplicacionDeAbono extends CasoDeUsoConFuncion<PeticionParaQuitar, void> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeQuitar) {
    super(dependencias.guardia);
  }

  /**
   * @throws MotivoInvalido si falta el motivo o pasa de 300 caracteres.
   * @throws RecursoNoEncontrado si la aplicación no existe.
   * @throws AplicacionNoVigente si ya se quitó.
   * @throws FechaAnteriorAlInicio si la fecha de inicio es posterior a hoy.
   * @throws AplicacionAutomaticaNoSeQuita si es la de la nota a la factura que corrige.
   */
  protected async correr(operador: Operador, { aplicacionId, motivo }: PeticionParaQuitar): Promise<void> {
    const motivoLimpio = motivoValido(motivo);
    const { aplicaciones, auditoria } = this.dependencias;
    const aplicacion = await this.bloqueada(aplicacionId);
    const fecha = await this.dependencias.reloj.hoy(operador);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, reabreSaldo: true });
    await auditoria.registrar({
      recurso: RECURSO_DE_APLICACIONES,
      registroId: aplicacionId,
      accion: 'quitar',
      anterior: dtoDeAplicacion(aplicacion),
      motivo: motivoLimpio,
    });
    await aplicaciones.desactivar(aplicacionId);
    await this.soltarElCargo(operador, aplicacion.cargoId);
  }

  /** La aplicación ya bloqueada, con su abono y su cargo; se vuelve a leer por si otra petición la quitó. */
  private async bloqueada(aplicacionId: string): Promise<AplicacionDeAbono> {
    const { aplicaciones, documentos } = this.dependencias;
    const previa = await aplicaciones.buscar(aplicacionId, false);
    if (!previa) throw new RecursoNoEncontrado('La aplicación');
    const abono = await documentoBloqueado(documentos, previa.abonoId);
    const cargo = await documentoBloqueado(documentos, previa.cargoId);
    const aplicacion = await aplicaciones.buscar(aplicacionId, true);
    if (!aplicacion?.vigente) throw new AplicacionNoVigente();
    const corregido = abono.documentoAfectadoId ? await documentos.buscarPorId(abono.documentoAfectadoId, false) : null;
    if (esAplicacionAutomatica(corregido, cargo)) throw new AplicacionAutomaticaNoSeQuita();
    return aplicacion;
  }

  private async soltarElCargo(operador: Operador, cargoId: string): Promise<void> {
    const { documentos, movimientos, libro } = this.dependencias;
    const cargo = await documentoBloqueado(documentos, cargoId);
    if (cargo.estado !== 'vigente' || !cargo.documentoId) return;
    if (!(await movimientos.tieneMovimientosVigentes(cargo))) await libro.marcar(operador, cargo.documentoId, false);
  }
}
