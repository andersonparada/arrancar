import { RecursoDuplicado } from '../../../core/compartido/aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Las chequeras (de cualquier empresa de la cuenta) cuyo ajuste fino ya no cabe. */
export interface ChequerasQueNoCaben {
  /** De la empresa activa, por su serie y rango. */
  deLaEmpresa: string[];
  /** De las demás empresas de la cuenta: solo cuántas, sin series ni nombres. */
  deOtrasEmpresas: number;
}

function enumerar({ deLaEmpresa, deOtrasEmpresas }: ChequerasQueNoCaben): string {
  const partes = deLaEmpresa.map((chequera) => `la chequera ${chequera}`);
  if (deOtrasEmpresas > 0) {
    const plural = deOtrasEmpresas === 1 ? '' : 's';
    partes.push(`${deOtrasEmpresas} chequera${plural} de otras empresas de la cuenta`);
  }
  return partes.join(' y ');
}

const detallesDe = (chequeras: ChequerasQueNoCaben) => ({
  chequeras: chequeras.deLaEmpresa,
  deOtrasEmpresas: chequeras.deOtrasEmpresas,
});

/** Pasar a la versión nueva de la base dejaría fuera del papel (o inválido) el ajuste fino de alguna chequera. */
export class AjustesNoCabenEnLaVersion extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajustes_no_caben_en_la_version';

  constructor(chequeras: ChequerasQueNoCaben) {
    super(
      `La versión nueva no se puede adoptar: el ajuste fino de ${enumerar(chequeras)} ya no cabe en el papel.`,
      detallesDe(chequeras),
    );
  }
}

/** Cambiar los ajustes del formato dejaría fuera del papel (o inválido) el ajuste fino de alguna chequera. */
export class AjustesNoCabenEnElFormato extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajustes_no_caben_en_el_formato';

  constructor(chequeras: ChequerasQueNoCaben) {
    super(
      `Los ajustes no se pueden guardar: el ajuste fino de ${enumerar(chequeras)} ya no cabe en el papel.`,
      detallesDe(chequeras),
    );
  }
}

/** Cambiar de base un formato que alguna chequera (de cualquier empresa de la cuenta) ajusta. */
export class FormatoConAjustesFinos extends ReglaDeNegocioInfringida {
  readonly codigo = 'formato_con_ajustes_finos';

  constructor(chequeras: number) {
    const plural = chequeras === 1 ? '' : 's';
    super(
      `Lo ajustan ${chequeras} chequera${plural}: cree otro formato con la base nueva o quite el ajuste fino de esas chequeras.`,
      { chequeras },
    );
  }
}

/** La huella confirmada ya no es la del formato actual: alguien lo cambió entre la prueba y el clic (HTTP 409). */
export class PruebaDesactualizada extends RecursoDuplicado {
  override readonly codigo = 'prueba_desactualizada';

  constructor() {
    super('El formato cambió después de imprimir la prueba: imprímala de nuevo.');
  }
}

/** Solo se adopta la última versión activa de la misma base (S-5). */
export class VersionDeBaseNoAdoptable extends ReglaDeNegocioInfringida {
  readonly codigo = 'version_de_base_no_adoptable';

  constructor() {
    super('Solo se puede adoptar la última versión activa de la base.');
  }
}

export class VersionYaAdoptada extends ReglaDeNegocioInfringida {
  readonly codigo = 'version_ya_adoptada';

  constructor() {
    super('Ya usa esa versión de la base.');
  }
}

/** Soporte retiró la base: se puede seguir usando donde ya está, pero no se elige para algo nuevo. */
export class PlantillaNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantilla_de_cheque_no_disponible';

  constructor() {
    super('Soporte retiró esta base de cheque: elija otra.');
  }
}

export class ChequeraSinPlantillaDirecta extends ReglaDeNegocioInfringida {
  readonly codigo = 'chequera_sin_plantilla_directa';

  constructor() {
    super('La chequera no usa una plantilla de fábrica: la versión se adopta en su formato.');
  }
}
