import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Aunque siga abusando, una entrada por usuario y empresa cada cuarto de hora: que no llene la bitácora. */
const ESPERA_ENTRE_ENTRADAS_EN_MS = 15 * 60_000;

/** Qué límite se superó; nunca el texto buscado, clientes ni saldos. */
export interface LimiteSuperado {
  consulta: 'buscar-clientes' | 'deuda-del-cliente';
  limite: number;
  ventana: string;
}

interface Dependencias {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  ahora: () => number;
}

/** Deja constancia de que un usuario superó el límite de consultas de clientes y deudas (§24.8-N.2). */
export class RegistrarLimiteDeConsultasSuperado extends CasoDeUsoConFuncion<LimiteSuperado, void> {
  readonly requisito = exento('Solo deja rastro en la auditoría; no toca caja, crédito ni cartera');

  private readonly ultimas = new Map<string, number>();

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** Si no se pudo escribir, la próxima vez se vuelve a intentar. */
  override async ejecutar(operador: Operador, superado: LimiteSuperado): Promise<void> {
    const clave = `${operador.empresaId}:${operador.usuarioId}`;
    const ahora = this.dependencias.ahora();
    const ultima = this.ultimas.get(clave);
    if (ultima !== undefined && ahora - ultima < ESPERA_ENTRE_ENTRADAS_EN_MS) return;
    this.ultimas.set(clave, ahora);
    try {
      await super.ejecutar(operador, superado);
    } catch (error) {
      this.ultimas.delete(clave);
      throw error;
    }
  }

  protected correr(operador: Operador, superado: LimiteSuperado): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'cuentas-por-cobrar.consultas-de-clientes',
      registroId: operador.usuarioId,
      accion: 'limite_superado',
      anterior: superado,
    });
  }
}
