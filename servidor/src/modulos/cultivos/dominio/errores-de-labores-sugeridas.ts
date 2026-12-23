import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class LaborSugeridaDesconocida extends DatoInvalido {
  readonly codigo = 'labor_sugerida_desconocida';

  constructor(nombre: string) {
    super(`"${nombre}" no está en la lista de labores de ese cultivo.`);
  }
}

export class RubroDeLaborNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'rubro_de_labor_no_disponible';

  constructor(rubro: string, labor: string) {
    super(`Para agregar "${labor}" cree o reactive el rubro "${rubro}".`);
  }
}
