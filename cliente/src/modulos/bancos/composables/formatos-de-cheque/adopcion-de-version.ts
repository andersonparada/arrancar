import type {
  FormatoDeChequeDetalle,
  FormatoDeChequeGuardado,
  FormatoDeCheque,
  PlantillaDeCheque,
} from '../../servicios/tipos-de-formatos-de-cheque';
import { cambiosEntreFormatos, type CambioDeFormato } from './cambios-entre-formatos';
import { formatoDeLaCuenta } from './capas-del-formato';
import { camposFueraDelPapel, type CampoFueraDelPapel } from './limites-del-papel';

/** Lo que se le muestra al operador antes de adoptar la versión nueva de la plantilla de un formato. */
export interface VistaDeAdopcion {
  registro: FormatoDeChequeGuardado;
  /** La versión que se adopta y lo que dijo soporte al publicarla. */
  version: number;
  motivo: string | null;
  /** El formato como está hoy y como quedaría (los mismos ajustes de la cuenta sobre la versión nueva). */
  antes: FormatoDeCheque;
  despues: FormatoDeCheque;
  cambios: CambioDeFormato[];
  /** Campos que con la versión nueva quedarían fuera del papel: el servidor no dejará adoptarla. */
  fueraDelPapel: CampoFueraDelPapel[];
}

/**
 * Arma la vista previa con los ajustes de la cuenta puestos sobre la versión nueva de la plantilla. `null` si no se
 * puede (el formato está dañado, la plantilla ya no se ofrece o no hay versión nueva): entonces no hay qué mostrar.
 */
export function vistaDeAdopcion(
  detalle: FormatoDeChequeDetalle,
  plantilla: PlantillaDeCheque | undefined,
): VistaDeAdopcion | null {
  if (!detalle.versionNueva || !detalle.resuelto || !plantilla) return null;
  const despues = formatoDeLaCuenta(plantilla.formato, detalle.ajustes);
  return {
    registro: detalle,
    version: plantilla.version,
    motivo: detalle.versionNueva.motivo,
    antes: detalle.resuelto,
    despues,
    cambios: cambiosEntreFormatos(detalle.resuelto, despues),
    fueraDelPapel: camposFueraDelPapel(despues),
  };
}

const CONSEJOS: Record<string, string> = {
  ajustes_no_caben_en_la_version:
    'Corrija el ajuste fino de esas chequeras (en cada chequera, Formato, Ajuste fino) o muévalo en este formato, y vuelva a intentarlo.',
  version_de_base_no_adoptable:
    'Cierre esta ventana y vuelva a abrir la lista: soporte publicó otra versión mientras tanto.',
  version_ya_adoptada: 'Este formato ya usa esa versión. Cierre la ventana y actualice la lista.',
};

/** Qué hacer cuando el servidor no deja adoptar: el mensaje del servidor dice qué pasó y esto, cómo seguir. */
export const consejoParaElRechazo = (codigo: string): string | null => CONSEJOS[codigo] ?? null;
