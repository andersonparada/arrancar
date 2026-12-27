import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ESPECIES_POR_OMISION, type Especie } from '../../../dominio/especies.js';
import { especiesUsables } from '../../../dominio/habilitacion-de-especies.js';
import { Raza } from '../../../dominio/raza.js';
import { RAZAS_INICIALES } from '../../../dominio/razas-iniciales.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { RepositorioRazas } from '../../puertos/repositorio-razas.js';

const porOmision = (especie: Especie): boolean => (ESPECIES_POR_OMISION as readonly Especie[]).includes(especie);

/**
 * Las especies a las que toca dar su lista: las usables que aún no tienen ninguna raza. Bovinos y búfalos se siembran
 * juntos una sola vez: si la empresa ya tiene razas de alguno de los dos, no vuelve a recibir las del otro.
 */
export function especiesPorSembrar(usables: readonly Especie[], conRazas: ReadonlySet<Especie>): Especie[] {
  const yaTieneLasPorOmision = [...conRazas].some(porOmision);
  return usables.filter((especie) => !conRazas.has(especie) && !(porOmision(especie) && yaTieneLasPorOmision));
}

/**
 * Da a la empresa del operador su lista sugerida de razas de cada especie que puede usar y aún no tiene ninguna, así
 * quien habilita ovejas después también recibe las suyas. Una vez sembrada, la empresa manda.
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
    const conRazas = new Set(await this.repositorio.especiesConRazas());
    const especies = especiesPorSembrar(usables, conRazas);
    if (especies.length === 0) return;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const razas = especies.flatMap((especie) =>
      (RAZAS_INICIALES[especie] ?? []).map((nombre) => Raza.crear(empresaId, { nombre, especie, activo: true })),
    );
    await this.repositorio.sembrar(razas);
  }
}
