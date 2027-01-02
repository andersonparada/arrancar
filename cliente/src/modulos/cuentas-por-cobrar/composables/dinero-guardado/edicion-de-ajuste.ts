import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ConteoDeDinero, SolicitudDeAjuste, TipoDeAjuste } from '../../servicios/tipos-de-dinero-guardado';
import {
  NOMBRES_DE_AJUSTE,
  TEXTOS_DE_AJUSTE,
  textoAntesDeFaltante,
  type DondeSeRegistranLasFacturas,
} from '../../textos-de-dinero-guardado';

export interface EdicionDeAjuste {
  tipo: TipoDeAjuste;
  motivo: string;
  /** Solo con un sobrante: la parte que puso el dueño. */
  delDueno: string;
}

export interface PreguntaDelAjuste {
  titulo: string;
  mensaje: string;
  textoConfirmar: string;
  textoCancelar: string;
  /** Si decir que no también cierra la ventana: falta anotar algo antes. */
  cierraSiNo: boolean;
}

const enCentavos = (monto: string | undefined): number => {
  const negativo = monto?.startsWith('-') ?? false;
  const centavos = aCentavos((monto ?? '0').replace('-', '')) ?? 0;
  return negativo ? -centavos : centavos;
};

export const faltaDinero = (conteo: ConteoDeDinero): boolean => enCentavos(conteo.diferencia) < 0;
export const esperadoEsNegativo = (conteo: ConteoDeDinero): boolean => enCentavos(conteo.efectivoEsperado) < 0;

/** El monto de la diferencia, sin signo. */
export const montoDeLaDiferencia = (conteo: ConteoDeDinero): string =>
  formatearMonto(centavosATexto(Math.abs(enCentavos(conteo.diferencia))));

export const tiposPosibles = (conteo: ConteoDeDinero): TipoDeAjuste[] =>
  faltaDinero(conteo) ? ['faltante'] : ['sobrante', 'dinero_del_dueno', 'saldo_inicial'];

export const edicionDeAjuste = (conteo: ConteoDeDinero | null): EdicionDeAjuste => ({
  tipo: conteo ? tiposPosibles(conteo)[0]! : 'faltante',
  motivo: '',
  delDueno: '',
});

export function erroresDeAjuste(edicion: EdicionDeAjuste, conteo: ConteoDeDinero): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.motivo.trim()) errores.motivo = 'Escriba qué pasó.';
  if (edicion.tipo !== 'sobrante' || !edicion.delDueno.trim()) return errores;
  const parte = aCentavos(edicion.delDueno);
  if (parte === null || parte <= 0 || parte >= enCentavos(conteo.diferencia)) {
    errores.delDueno = 'Es una parte de la diferencia. Si la puso toda el dueño, elija «Dinero del dueño».';
  }
  return errores;
}

export function solicitudDeAjuste({ tipo, motivo, delDueno }: EdicionDeAjuste): SolicitudDeAjuste {
  const parte = tipo === 'sobrante' && delDueno.trim() ? centavosATexto(aCentavos(delDueno) ?? 0) : null;
  return {
    tipo,
    motivo: motivo.trim(),
    ...(tipo === 'faltante' ? { destinoDelFaltante: 'perdida' as const } : {}),
    ...(parte ? { delDueno: parte } : {}),
  };
}

const preguntaPrevia = (tipo: TipoDeAjuste, facturas: DondeSeRegistranLasFacturas): string | undefined => {
  if (tipo === 'faltante') return textoAntesDeFaltante(facturas);
  return tipo === 'sobrante' ? TEXTOS_DE_AJUSTE.antesDeSobrante : undefined;
};

/** Lo que se pregunta antes de guardar, con el resumen de lo que va a pasar. */
export function preguntaDelAjuste(
  { tipo }: EdicionDeAjuste,
  conteo: ConteoDeDinero,
  facturas: DondeSeRegistranLasFacturas = {},
): PreguntaDelAjuste {
  const resumen = `Se anotará «${NOMBRES_DE_AJUSTE[tipo]}» por ${montoDeLaDiferencia(conteo)}.`;
  const comun = { titulo: 'Antes de guardar', textoCancelar: 'Volver', cierraSiNo: false };
  if (tipo === 'saldo_inicial' && esperadoEsNegativo(conteo)) {
    return {
      ...comun,
      mensaje: `${TEXTOS_DE_AJUSTE.esperadoNegativo}\n\n${resumen}`,
      textoConfirmar: 'No falta nada, guardar',
      textoCancelar: 'Falta anotar algo',
      cierraSiNo: true,
    };
  }
  const previa = preguntaPrevia(tipo, facturas);
  return { ...comun, mensaje: previa ? `${previa}\n\n${resumen}` : resumen, textoConfirmar: 'Guardar' };
}
