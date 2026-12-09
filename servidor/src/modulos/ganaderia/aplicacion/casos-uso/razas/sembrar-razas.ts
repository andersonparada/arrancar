import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { especiesUsables } from '../../../dominio/habilitacion-de-especies.js';
import { Raza } from '../../../dominio/raza.js';
import { RAZAS_INICIALES } from '../../../dominio/razas-iniciales.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { RepositorioRazas } from '../../puertos/repositorio-razas.js';

/**
 * Da a la empresa del operador su lista sugerida de razas, solo de las especies que puede usar. Solo actúa si no tiene
 * ninguna; una vez sembrada, la empresa manda y nada se vuelve a agregar.
 *
 * Corre dentro de la unidad de trabajo de quien la llama.
 */
export class SembrarRazas {
  constructor(
    private readonly repositorio: RepositorioRazas,
    private readonly configuracion: ConfiguracionDeGanaderia,
  ) {}

  async ejecutar(operador: Operador): Promise<void> {
    if (await this.repositorio.hayAlguna()) return;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const especies = especiesUsables(await this.configuracion.especiesHabilitadas(operador));
    const razas = especies.flatMap((especie) =>
      (RAZAS_INICIALES[especie] ?? []).map((nombre) => Raza.crear(empresaId, { nombre, especie, activo: true })),
    );
    await this.repositorio.sembrar(razas);
  }
}
