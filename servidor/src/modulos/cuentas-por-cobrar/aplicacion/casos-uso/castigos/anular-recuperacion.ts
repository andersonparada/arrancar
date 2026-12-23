import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { exigirRecuperacionSinCobrar } from '../../../dominio/castigo.js';
import { RecuperacionNoVigente } from '../../../dominio/errores-de-castigos.js';
import { RecuperacionAnulada } from '../../../dominio/eventos-de-castigos.js';
import { datosDeLaRecuperacion } from '../../apoyo/castigos/datos-de-los-eventos.js';
import { RECURSO_DE_CASTIGOS, type DependenciasDeCastigos } from '../../apoyo/castigos/dependencias-de-castigos.js';
import { bloquearCastigoVigente, leerCastigo, saldoDelCargo } from '../../apoyo/castigos/leer-castigo.js';
import { recuperacionDto, type CastigoDto } from '../../dto/castigo.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/** Anula una recuperación: el saldo reabierto se cierra otra vez. No se puede si ya se cobró o se rebajó. */
export class AnularRecuperacion extends CasoDeUsoConFuncion<{ id: string; motivo: string }, CastigoDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeCastigos) {
    super(dependencias.guardia);
  }

  /** @throws MotivoInvalido, RecursoNoEncontrado, RecuperacionNoVigente, RecuperacionYaCobrada */
  protected async correr(operador: Operador, pedido: { id: string; motivo: string }): Promise<CastigoDto> {
    const motivo = motivoValido(pedido.motivo);
    const { castigos, auditoria, publicadorEventos, reloj } = this.dependencias;
    const previa = await castigos.buscarRecuperacion(pedido.id);
    if (!previa) throw new RecursoNoEncontrado('La recuperación');
    const bloqueado = await bloquearCastigoVigente(this.dependencias, previa.castigoId);
    const recuperacion = await castigos.buscarRecuperacion(pedido.id);
    if (recuperacion?.estado !== 'vigente') throw new RecuperacionNoVigente();
    exigirRecuperacionSinCobrar(recuperacion, await saldoDelCargo(this.dependencias, bloqueado.castigo.cargoId));
    await auditoria.registrar({
      ...{ recurso: RECURSO_DE_CASTIGOS, registroId: recuperacion.id, accion: 'anular' },
      ...{ anterior: recuperacionDto(recuperacion), motivo },
    });
    await castigos.anularRecuperacion(recuperacion.id, { anuladoPor: operador.usuarioId, motivo });
    const fechaDeAnulacion = await reloj.hoy(operador);
    const datos = { ...datosDeLaRecuperacion(operador, recuperacion, bloqueado), fechaDeAnulacion };
    await publicadorEventos.publicar([new RecuperacionAnulada(datos)]);
    return leerCastigo(this.dependencias, operador, bloqueado.castigo.id);
  }
}
