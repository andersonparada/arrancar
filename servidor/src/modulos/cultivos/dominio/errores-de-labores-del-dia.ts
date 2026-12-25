import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { enDiaMesAnio } from './subproducto-tras-cierre.js';

/** Algo de «El día de la cuadrilla» que Cultivos no admite; el mensaje lo lee quien anota en el campo. */
export class LaborDelDiaRechazada extends ReglaDeNegocioInfringida {
  constructor(
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
  }
}

export const siembraSeAnotaEnCultivos = () =>
  new LaborDelDiaRechazada(
    'siembra_se_anota_en_cultivos',
    'Las labores de esta siembra se anotan en Cultivos. Déjela como trabajo general o avise a la oficina.',
  );

export const laborSinEnlace = (labor: string) =>
  new LaborDelDiaRechazada(
    'labor_sin_enlace_con_cultivos',
    `«${labor}» no está enlazada con Cultivos. Avise a la oficina, o anótela como trabajo general.`,
  );

export const siembraNoDisponible = (nombre: string, cerradaEl: string | null) =>
  new LaborDelDiaRechazada(
    'siembra_no_disponible',
    `«${nombre}» ${cerradaEl ? `se cerró el ${enDiaMesAnio(cerradaEl)}` : 'ya no está abierta'}. Elija otra o déjelo como trabajo general.`,
  );

export const lugarNoAdmitido = (mensaje: string) => new LaborDelDiaRechazada('lugar_no_admitido', mensaje);

/** El formulario de Cultivos, desde la fecha en que los jornales vienen de «El día de la cuadrilla». */
export const jornalesSeAnotanEnElDia = () =>
  new LaborDelDiaRechazada('jornales_se_anotan_en_el_dia', 'Los jornales se anotan en El día de la cuadrilla.');

export const laborDelDiaNoSeAnula = () =>
  new LaborDelDiaRechazada(
    'labor_del_dia_de_cuadrilla',
    'Esta labor se anotó en El día de la cuadrilla: corríjala allí.',
  );

/** Una planilla no puede cargar ni quitar costo de una siembra cerrada: se reabre primero. */
export const siembraCerradaParaLaPlanilla = (
  { nombre, fechaDeCierre }: { nombre: string; fechaDeCierre: string | null },
  al: 'aprobar' | 'anular',
) =>
  new LaborDelDiaRechazada(
    'siembra_cerrada_para_la_planilla',
    `La siembra «${nombre}» ${fechaDeCierre ? `se cerró el ${enDiaMesAnio(fechaDeCierre)}` : 'ya no está abierta'} y esta planilla tiene mano de obra suya. Pida que la reabran en Cultivos, vuelva a ${al} la planilla y ciérrela otra vez.`,
  );

export const laborDeLaPlanillaNoVisible = () =>
  new LaborDelDiaRechazada(
    'labor_de_la_planilla_no_visible',
    'No se encontró en Cultivos una labor de esta planilla: quien la aprueba debe ver todas sus fincas.',
  );

/** Quitar solo lo que se ve dejaría costo de una planilla anulada en las demás fincas. */
export const costoDeLaPlanillaNoVisible = () =>
  new LaborDelDiaRechazada(
    'costo_de_la_planilla_no_visible',
    'Esta planilla cargó mano de obra en fincas que usted no ve: la anula quien las vea todas.',
  );
