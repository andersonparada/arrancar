import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Especie } from '../../../dominio/especies.js';
import { especiesUsables } from '../../../dominio/habilitacion-de-especies.js';
import { Raza } from '../../../dominio/raza.js';
import { RAZAS_INICIALES } from '../../../dominio/razas-iniciales.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { RepositorioRazas } from '../../puertos/repositorio-razas.js';

/** Las especies usables a las que todavía no se les ha dado su lista. */
export function especiesPorSembrar(usables: readonly Especie[], sembradas: ReadonlySet<Especie>): Especie[] {
  return usables.filter((especie) => !sembradas.has(especie));
}

/**
 * Da a la empresa del operador, una sola vez por especie, la lista sugerida de razas de cada especie que puede usar: se
 * llama antes de leer las razas, así existen desde que la especie se habilita. Queda anotado, y lo que la empresa borre
 * después no vuelve. La especie que ya tenía razas propias no recibe la lista.
 *
 * Corre dentro de la unidad de trabajo de quien la llama.
 */
export class SembrarRazas {
  constructor(
    private readonly repositorio: RepositorioRazas,
    private readonly configuracion: ConfiguracionDeGanaderia,
  ) {}

  async ejecutar(operador: Operador): Promise<void> {
    const usables = especiesUsables(await this.configuracion.especiesHabilitadas(operador));
    const sembradas = new Set(await this.repositorio.especiesSembradas());
    const especies = especiesPorSembrar(usables, sembradas).filter((especie) => RAZAS_INICIALES[especie]);
    if (especies.length === 0) return;
    const conRazas = new Set(await this.repositorio.especiesConRazas());
    await this.repositorio.sembrar(
      this.listas(
        operador,
        especies.filter((especie) => !conRazas.has(especie)),
      ),
    );
    await this.repositorio.marcarSembradas(especies);
  }

  private listas(operador: Operador, especies: readonly Especie[]): Raza[] {
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    return especies.flatMap((especie) =>
      (RAZAS_INICIALES[especie] ?? []).map((nombre) => Raza.crear(empresaId, { nombre, especie, activo: true })),
    );
  }
}
