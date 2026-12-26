import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AsuntoDeInforme, DatosDeInforme, MedioDeInforme } from '../../servicios/informes.api';

export const NOMBRES_DE_ASUNTO: Record<AsuntoDeInforme, string> = {
  no_alcanza: 'No alcanza lo que se retiene',
  disputa: 'Hay otra orden o dinero en disputa',
  pide_aclaracion: 'Se pide una aclaración',
  otro: 'Otro asunto',
};

export const NOMBRES_DE_MEDIO_DE_INFORME: Record<MedioDeInforme, string> = {
  en_persona: 'En persona',
  correo: 'Correo',
  mensajeria: 'Mensajería',
  otro: 'Otro medio',
};

export interface EdicionDeInforme {
  planillaId: string | null;
  asunto: AsuntoDeInforme | null;
  fecha: string;
  medio: MedioDeInforme | null;
  acuse: string;
  notas: string;
}

export const informeVacio = (
  hoy: string,
  previo: { planillaId?: string | null; asunto?: AsuntoDeInforme | null } = {},
): EdicionDeInforme => ({
  planillaId: previo.planillaId ?? null,
  asunto: previo.asunto ?? null,
  fecha: hoy,
  medio: null,
  acuse: '',
  notas: '',
});

const demasiadoLargo = (texto: string, maximo: number): boolean => texto.trim().length > maximo;

function erroresDeLoEscrito({ acuse, notas }: EdicionDeInforme): Record<string, string> {
  return {
    ...(demasiadoLargo(acuse, 150) ? { acuse: 'Acorte el acuse a 150 letras o menos.' } : {}),
    ...(demasiadoLargo(notas, 300) ? { notas: 'Acorte las notas a 300 letras o menos.' } : {}),
  };
}

export function erroresDeInforme(edicion: EdicionDeInforme, hoy: string): Record<string, string> {
  const { asunto, fecha, medio } = edicion;
  return {
    ...erroresDeLoEscrito(edicion),
    ...(asunto ? {} : { asunto: 'Elija de qué informa.' }),
    ...(medio ? {} : { medio: 'Elija cómo lo entregó.' }),
    ...(fecha && fecha <= hoy ? {} : { fecha: 'Escriba cuándo lo entregó; no puede ser futura.' }),
  };
}

export const datosDeInforme = (edicion: EdicionDeInforme): DatosDeInforme => ({
  planillaId: edicion.planillaId,
  asunto: edicion.asunto!,
  fecha: edicion.fecha,
  medio: edicion.medio!,
  acuse: textoONulo(edicion.acuse),
  notas: textoONulo(edicion.notas),
});

export const tituloDeInforme = ({ asunto, fecha }: Pick<DatosDeInforme, 'asunto' | 'fecha'>): string =>
  `${NOMBRES_DE_ASUNTO[asunto]} · ${formatearFecha(fecha)}`;
