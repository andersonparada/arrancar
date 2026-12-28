import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del ciclo no cumple sus reglas. */
export class CicloInvalido extends DatoInvalido {
  readonly codigo = 'ciclo_invalido';
}

/** Un dato de la plantación no cumple sus reglas. */
export class PlantacionInvalida extends DatoInvalido {
  readonly codigo = 'plantacion_invalida';
}

/** Un renglón del presupuesto no cumple sus reglas. */
export class RenglonDePresupuestoInvalido extends DatoInvalido {
  readonly codigo = 'renglon_de_presupuesto_invalido';
}

/** La variedad elegida es de otro cultivo. */
export class VariedadDeOtroCultivo extends DatoInvalido {
  readonly codigo = 'variedad_de_otro_cultivo';

  constructor() {
    super('La variedad elegida no es del cultivo.');
  }
}

/** La clase del ciclo no corresponde al cultivo (anual, permanente o ciclo productivo). */
export class ClaseDeCicloNoAdmitida extends DatoInvalido {
  readonly codigo = 'clase_de_ciclo_no_admitida';
}

/** La parcela no tiene en la fecha de siembra un uso de cultivo que admita esa clase de ciclo. */
export class ParcelaSinUsoDeCultivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_sin_uso_de_cultivo';

  constructor(parcela: string, uso: string | null) {
    super(
      `La parcela ${parcela} no tiene un uso de cultivo en esa fecha (uso en esa fecha: ${uso ?? 'ninguno'}). Cámbielo en Parcelas.`,
      { parcela, uso },
    );
  }
}

/** La parcela no tiene superficie útil medida: no se puede comprobar que el área sembrada quepa. */
export class ParcelaSinSuperficieUtil extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_sin_superficie_util';

  constructor(parcela: string, fecha: string) {
    const [anio, mes, dia] = fecha.split('-');
    super(
      `La parcela ${parcela} no tiene superficie útil medida en esa fecha (${dia}/${mes}/${anio}): registre en Parcelas una medición con esa fecha o anterior, o cambie la fecha de siembra.`,
      { parcela, fecha },
    );
  }
}

/** La parcela está inactiva o es de otra localidad que la del registro. */
export class ParcelaNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_no_disponible';

  constructor(parcela: string, motivo: string) {
    super(`La parcela ${parcela} ${motivo}.`, { parcela });
  }
}

/** Los ciclos abiertos que se traslapan en fechas ocupan más que la superficie útil de la parcela. */
export class AreaSembradaMayorQueUtil extends ReglaDeNegocioInfringida {
  readonly codigo = 'area_sembrada_mayor_que_util';

  /** La parcela que se pasa, si quien la recibe necesita saber cuál es. */
  readonly parcelaId: string | null;

  constructor(
    parcela: string,
    detalles: { utilM2: string; ocupadaM2: string },
    opciones: { parcelaId?: string; mensaje?: string } = {},
  ) {
    super(
      opciones.mensaje ??
        `El área sembrada en la parcela ${parcela} (${detalles.ocupadaM2} m²) pasa de su superficie útil (${detalles.utilM2} m²).`,
      detalles,
    );
    this.parcelaId = opciones.parcelaId ?? null;
  }
}

/** Lo que no cabe es la suma de un terreno con sus divisiones, que comparten la superficie. */
export class AreaSembradaEntreDivisiones extends AreaSembradaMayorQueUtil {}

/** La parcela tiene un ciclo abierto o una plantación vigente: no se inactiva, no se elimina ni se le cierra el uso. */
export class ParcelaConCicloAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_con_ciclo_abierto';
}

/** El ciclo ya no admite cambios (está cerrado o anulado). */
export class CicloNoAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_abierto';

  constructor() {
    super('El ciclo está cerrado o anulado.');
  }
}

/** La plantación ya tiene su ciclo de formación. */
export class FormacionYaAbierta extends ReglaDeNegocioInfringida {
  readonly codigo = 'formacion_ya_abierta';

  constructor() {
    super('La plantación ya tiene su ciclo de formación.');
  }
}

/** La plantación no está en producción: no admite campañas. */
export class PlantacionNoProductiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_no_productiva';

  constructor() {
    super('La plantación no está en producción: solo admite un ciclo de formación.');
  }
}

/** El ciclo principal tiene ciclos asociados abiertos que ya no cabrían en sus parcelas o en su área. */
export class CicloConAsociadosAbiertos extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_con_asociados_abiertos';

  constructor(asociado: string) {
    super(
      `El ciclo asociado ${asociado} sigue abierto sobre este ciclo: ciérrelo o anúlelo primero, o deje al principal con sus parcelas y su área.`,
      { asociado },
    );
  }
}

/** El código ya es de un ciclo que existía antes de importar el archivo. */
export class CodigoDeCicloRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'codigo_de_ciclo_repetido';

  constructor(codigo: string) {
    super(`Ya existe un ciclo con el código ${codigo}.`, { codigo });
  }
}

/** El código ya es de una plantación que existía antes de importar el archivo. */
export class CodigoDePlantacionRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'codigo_de_plantacion_repetido';

  constructor(codigo: string) {
    super(`Ya existe una plantación con el código ${codigo}.`, { codigo });
  }
}

/** El ciclo de formación de una plantación en formación no se anula: la plantación seguiría en pie sin ciclo. */
export class FormacionDePlantacionVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'formacion_de_plantacion_vigente';

  constructor() {
    super('El ciclo de formación no se anula mientras su plantación esté en formación.');
  }
}
