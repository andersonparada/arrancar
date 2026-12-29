import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { PropuestaDeCompensacion } from '../../servicios/tipos-de-compensaciones';
import {
  centavos,
  lineasDe,
  MAXIMO_DE_DOCUMENTOS,
  renglonesDelLado,
  totalDe,
  type EdicionDeCompensacion,
  type Lado,
  type RenglonPorElegir,
} from './edicion-de-compensacion';

type Errores = Record<string, string>;

const dinero = (cantidad: number): string => formatearMonto(centavosATexto(cantidad));

/** La clave del error de un documento: el lado y su id. */
export const claveDelMonto = (lado: Lado, cargoId: string): string => `${lado}.${cargoId}`;

function errorDelMonto(renglon: RenglonPorElegir, monto: string): string | null {
  if (!monto.trim()) return null;
  if (centavos(monto) <= 0) return 'Escriba un monto mayor que cero, con hasta dos decimales.';
  const maximo = centavos(renglon.maximo);
  return centavos(monto) > maximo ? `De este documento puede compensar hasta ${dinero(maximo)}.` : null;
}

function erroresDeLosMontos(propuesta: PropuestaDeCompensacion, edicion: EdicionDeCompensacion): Errores {
  const errores: Errores = {};
  for (const lado of ['porCobrar', 'porPagar'] as const) {
    for (const renglon of renglonesDelLado(propuesta, lado)) {
      const error = errorDelMonto(renglon, edicion[lado][renglon.cargoId] ?? '');
      if (error) errores[claveDelMonto(lado, renglon.cargoId)] = error;
    }
  }
  return errores;
}

function errorDeLasSumas({ porCobrar, porPagar }: EdicionDeCompensacion): string | null {
  const [meDeben, lesDebo] = [totalDe(porCobrar), totalDe(porPagar)];
  if (meDeben === 0 || lesDebo === 0) return 'Elija al menos un documento de cada lado.';
  if (meDeben !== lesDebo) {
    return `Las dos sumas deben ser iguales: hay ${dinero(Math.abs(meDeben - lesDebo))} de diferencia.`;
  }
  const muchos = [porCobrar, porPagar].some((montos) => lineasDe(montos).length > MAXIMO_DE_DOCUMENTOS);
  return muchos ? `Caben hasta ${MAXIMO_DE_DOCUMENTOS} documentos de cada lado: deje el resto para otra.` : null;
}

/** El servidor no junta facturas con ventas sin factura en una misma compensación. */
function mezclaDeClases(propuesta: PropuestaDeCompensacion, { porCobrar }: EdicionDeCompensacion): string | null {
  const clases = new Set(
    propuesta.porCobrar.filter(({ cargoId }) => centavos(porCobrar[cargoId]) > 0).map(({ clase }) => clase),
  );
  return clases.size > 1 ? 'No junte facturas con ventas sin factura: haga una compensación para cada una.' : null;
}

function erroresDelAcuerdo(edicion: EdicionDeCompensacion, hoy: string): Errores {
  const errores: Errores = {};
  if (!edicion.referenciaDelAcuerdo.trim()) errores.referenciaDelAcuerdo = 'Escriba el número o nombre del papel.';
  if (edicion.tipoDeRespaldo !== 'liquidacion_firmada') {
    if (!edicion.numeroDeRespaldo.trim()) errores.numeroDeRespaldo = 'Escriba el número de la escritura o contrato.';
    if (!edicion.fechaDeRespaldo) errores.fechaDeRespaldo = 'Escriba la fecha de la escritura o contrato.';
  }
  if (edicion.fecha > hoy) errores.fecha = 'La fecha no puede ser futura.';
  if (esDeOtroMes(edicion.fecha, hoy) && !edicion.motivoDeLaFecha.trim()) {
    errores.motivoDeLaFecha = 'La fecha es de otro mes: escriba por qué.';
  }
  return errores;
}

export const esDeOtroMes = (fecha: string, hoy: string): boolean => !!fecha && fecha.slice(0, 7) !== hoy.slice(0, 7);

/** Lo que se ve mal antes de enviar; el servidor comprueba lo demás. */
export function erroresDeCompensacion(
  propuesta: PropuestaDeCompensacion,
  edicion: EdicionDeCompensacion,
  hoy: string,
): Errores {
  const errores = { ...erroresDeLosMontos(propuesta, edicion), ...erroresDelAcuerdo(edicion, hoy) };
  const delTotal = mezclaDeClases(propuesta, edicion) ?? errorDeLasSumas(edicion);
  return delTotal ? { ...errores, porPagar: delTotal } : errores;
}
