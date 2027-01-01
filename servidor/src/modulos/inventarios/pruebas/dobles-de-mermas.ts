import type { AjusteGuardado, RepartoDeMerma } from '../aplicacion/puertos/repositorio-de-ajustes.js';
import type {
  CalculoDeMerma,
  LecturaDeMerma,
  RepositorioDeCalculosDeMerma,
} from '../aplicacion/puertos/calculos-de-merma.js';

/** Sin lecturas no hay merma, como una empresa sin porcentajes; cada prueba pone las suyas. */
export class CalculosDeMermaEnMemoria implements RepositorioDeCalculosDeMerma {
  lecturas: LecturaDeMerma[] = [];
  readonly guardados = new Map<string, readonly CalculoDeMerma[]>();

  async delConteo(): Promise<LecturaDeMerma[]> {
    return this.lecturas;
  }

  async delAjuste(ajusteId: string): Promise<LecturaDeMerma[]> {
    return this.guardados.has(ajusteId) ? this.lecturas : [];
  }

  async guardar(ajusteId: string, calculos: readonly CalculoDeMerma[]): Promise<void> {
    if (calculos.length > 0) this.guardados.set(ajusteId, calculos);
  }

  async actualizar(ajusteId: string, calculos: readonly CalculoDeMerma[]): Promise<void> {
    this.guardados.set(ajusteId, calculos);
  }
}

export function repartirEnMemoria(ajuste: AjusteGuardado, { cambios, nuevas }: RepartoDeMerma): void {
  for (const { id, cantidad, causa } of cambios) {
    Object.assign(
      ajuste.lineas.find((linea) => linea.id === id)!,
      { cantidad, causa },
    );
  }
  ajuste.lineas.push(...nuevas);
}
