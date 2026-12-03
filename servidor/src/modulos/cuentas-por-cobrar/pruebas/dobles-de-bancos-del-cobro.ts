import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  DepositoPorRegistrar,
  NotaParaCobrar,
  NotasDeBancos,
  OrdenesAlBanco,
} from '../aplicacion/puertos/puertos-de-cobros.js';

export class NotasEnMemoria implements NotasDeBancos {
  notas = new Map<string, NotaParaCobrar>();

  async bloquear(movimientoId: string): Promise<NotaParaCobrar | null> {
    return this.notas.get(movimientoId) ?? null;
  }

  sembrar(cambios: Partial<NotaParaCobrar> = {}): NotaParaCobrar {
    const nota: NotaParaCobrar = {
      movimientoId: crypto.randomUUID(),
      cuentaBancariaId: crypto.randomUUID(),
      fecha: '2026-03-15',
      montoCentavos: 5000,
      numero: 1,
      ligable: true,
      ...cambios,
    };
    this.notas.set(nota.movimientoId, nota);
    return nota;
  }
}

export class BancoEnMemoria implements OrdenesAlBanco {
  depositos: DepositoPorRegistrar[] = [];

  async registrarDeposito(_operador: Operador, deposito: DepositoPorRegistrar): Promise<{ movimientoId: string }> {
    this.depositos.push(deposito);
    return { movimientoId: crypto.randomUUID() };
  }
}
