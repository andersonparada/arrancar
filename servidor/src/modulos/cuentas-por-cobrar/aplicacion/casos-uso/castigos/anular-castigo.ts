import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { CastigoConRecuperaciones } from '../../../dominio/errores-de-castigos.js';
import { CastigoAnulado } from '../../../dominio/eventos-de-castigos.js';
import { datosDelCastigo } from '../../apoyo/castigos/datos-de-los-eventos.js';
import { RECURSO_DE_CASTIGOS, type DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { bloquearCastigoVigente, leerCastigo } from '../../apoyo/castigos/leer-castigo.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { soltarCargo } from '../../apoyo/saldo-a-favor/soltar-cargo.js';
import type { CastigoDto } from '../../dto/castigo.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/**
 * Anula un castigo: el cargo vuelve a deberlo. Primero se anulan sus recuperaciones (no se arrastran solas). Queda
 * anulado con su motivo y en la auditoría; nunca se borra.
 */
export class AnularCastigo extends CasoDeUsoConFuncion<{ id: string; motivo: string }, CastigoDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /** @throws MotivoInvalido, RecursoNoEncontrado, CastigoNoVigente, CastigoConRecuperaciones, FechaAnteriorAlInicio */
  protected async correr(operador: Operador, pedido: { id: string; motivo: string }): Promise<CastigoDto> {
    const motivo = motivoValido(pedido.motivo);
    const { castigo, documento } = await bloquearCastigoVigente(this.dependencias, pedido.id);
    const { castigos, auditoria, publicadorEventos, reloj } = this.dependencias;
    const recuperaciones = await castigos.recuperaciones([castigo.id]);
    if (recuperaciones.some(({ estado }) => estado === 'vigente')) throw new CastigoConRecuperaciones();
    const hoy = await reloj.hoy(operador);
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha: hoy, reabreSaldo: true });
    const anterior = await leerCastigo(this.dependencias, operador, castigo.id);
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_CASTIGOS, registroId: castigo.id, accion: 'anular' },
      ...{ anterior, motivo },
    });
    await castigos.anular(castigo.id, { anuladoPor: operador.usuarioId, motivo });
    await soltarCargo(this.dependencias, operador, castigo.cargoId);
    const datos = { ...datosDelCastigo(operador, castigo, documento), fechaDeAnulacion: hoy };
    await publicadorEventos.publicar([new CastigoAnulado(datos)]);
    return leerCastigo(this.dependencias, operador, castigo.id);
  }
}
