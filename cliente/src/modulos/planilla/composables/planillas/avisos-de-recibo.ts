import type { Recibo } from '../../servicios/planillas.api';
import type { AvisoDeRecibo, LineaDeRecibo } from '../../servicios/planillas.tipos';
import { notaDelSeptimo, TEXTOS_DEL_SEPTIMO, textoDelSeptimo } from '../faltas/septimo-con-falta';
import { textoDelAjusteReducido, textoDelSaldoAjustado } from './avisos-del-saldo-ajustado';
import { TEXTOS_DE_AVISOS_DE_EMBARGOS, type Gravedad, type TextoDeAviso } from './avisos-de-embargos';
import { textoDeLaCuota, textoDelFaltanteDeLaCuota } from './avisos-de-la-cuota-del-mes';
import { textoDeComplemento } from './avisos-de-complementos';
import { TEXTOS_DE_AVISOS_DEL_DESCANSO, textoDelDescanso } from './avisos-del-descanso';
import { TEXTOS_DE_PRESTACION } from './avisos-de-prestacion';
import { TEXTOS_DE_VACACIONES } from './avisos-de-vacaciones';
import { TEXTOS_DE_FINIQUITO, textoDelSaldoSinCubrir } from './avisos-de-finiquito';

/** Lo que dice cada aviso del cálculo y qué hacer; un código que no se conoce se muestra tal cual. */
const TEXTOS: Record<string, TextoDeAviso> = {
  ...TEXTOS_DE_AVISOS_DE_EMBARGOS,
  ...TEXTOS_DE_AVISOS_DEL_DESCANSO,
  ...TEXTOS_DE_VACACIONES,
  ...TEXTOS_DEL_SEPTIMO,
  ...TEXTOS_DE_PRESTACION,
  datos_incompletos: {
    texto: 'Falta su DPI o su fecha de nacimiento. Complételo desde su ficha y vuelva a calcular.',
    gravedad: 'revisar',
  },
  cuota_del_igss_recortada: { texto: 'La cuota del IGSS bajó porque cambió el salario', gravedad: 'revisar' },
  salario_bajo_el_minimo: {
    texto:
      'Gana menos del mínimo de ley. Corrija el salario de la persona; si es correcto, al aprobar se le pedirá el motivo solo si la empresa lo exige.',
    gravedad: 'revisar',
  },
  complemento_no_pagado: {
    texto:
      'Hay días que no llegan al salario mínimo y no se completaron. Si es correcto, al aprobar se le pedirá el motivo solo si la empresa lo exige.',
    gravedad: 'revisar',
  },
  jornal_no_completado: {
    texto:
      'Hay días que no llegan al jornal pactado y no se completaron. Si es correcto, al aprobar se le pedirá el motivo solo si la empresa lo exige.',
    gravedad: 'revisar',
  },
  especie_sobre_el_tope: {
    texto:
      'Los alimentos pasan del 30 % del salario en dinero: el exceso no cuenta para el mínimo ni se descuenta del pago.',
    gravedad: 'informativo',
  },
  complemento_ya_pagado: {
    texto: 'Ese día ya se había pagado un complemento. No se descuenta.',
    gravedad: 'informativo',
  },
  sin_minimo_para_la_fecha: {
    texto:
      'No hay salario mínimo cargado para uno de sus días, así que ese día no se pudo revisar ni completar. Avise a soporte y vuelva a calcular.',
    gravedad: 'revisar',
  },
  dias_sin_dpi_excedidos: {
    texto:
      'Lleva más días sin DPI de los permitidos. Pídale el DPI y complete sus datos; si sigue pendiente, al aprobar se le pedirá el motivo solo si la empresa lo exige.',
    gravedad: 'revisar',
  },
  localidad_sin_departamento: {
    texto:
      'Su localidad no tiene departamento, así que no se pudo comparar con el mínimo y la planilla no se puede aprobar. Complete la localidad y vuelva a calcular.',
    gravedad: 'revisar',
  },
  novedad_fuera_de_la_relacion: {
    texto: 'Tiene novedades fuera de las fechas de su relación laboral; no se pagaron.',
    gravedad: 'revisar',
  },
  suspension_sin_cobertura_igss: {
    texto:
      'Suspensión sin cobertura del IGSS: la empresa debe pagar una parte del salario, según el porcentaje de la escala por antigüedad (Código de Trabajo, art. 67).',
    gravedad: 'revisar',
  },
  permiso_con_goce_sin_tarifa: {
    texto: 'Tiene permiso con goce pero no hay tarifa por día para pagarlo. Revise su condición.',
    gravedad: 'revisar',
  },
  afiliado_sin_numero: {
    texto: 'Está afiliado al IGSS pero falta su número de afiliación. Complételo en su ficha.',
    gravedad: 'revisar',
  },
  empresa_no_inscrita_en_igss: {
    texto: 'La empresa no está inscrita en el IGSS: no se calcularon cuotas.',
    gravedad: 'revisar',
  },
  inscripcion_en_tramite: {
    texto: 'La inscripción de la empresa en el IGSS está en trámite.',
    gravedad: 'informativo',
  },
  sin_igss: { texto: 'No está afiliado al IGSS: no lleva cuotas.', gravedad: 'revisar' },
  septimo_entre_periodos: {
    texto: 'Su semana queda entre dos planillas: el séptimo se paga al completarse.',
    gravedad: 'informativo',
  },
  deuda_sin_monto_total: {
    texto:
      'Tiene un anticipo o una deuda con el patrono sin monto total: no se le descontó nada. Complete el monto adeudado en el descuento.',
    gravedad: 'revisar',
  },
  vale_excede_devengado: {
    texto:
      'Su vale del período no cupo completo en esta planilla: lo que falta se cobra en las siguientes, en los períodos mínimos del plan. Avise a la persona.',
    gravedad: 'revisar',
  },
  cuota_laboral_a_cargo_de_la_empresa: {
    texto: 'La empresa paga la diferencia de la cuota laboral del IGSS y no se le cobra después a la persona.',
    gravedad: 'revisar',
  },
  periodo_de_pago_mayor_al_legal: {
    texto:
      'Es trabajo manual y se le paga cada mes: la ley (Código de Trabajo, art. 92) pide pagarle al menos cada quincena. Cambie su grupo de pago o, si su trabajo es intelectual o doméstico, la clase de trabajo del puesto.',
    gravedad: 'revisar',
  },
  jornalero_sin_dias: { texto: 'No devengó días: no tiene recibo.', gravedad: 'informativo' },
  ...TEXTOS_DE_FINIQUITO,
};

/** El texto de un aviso de saldo o de ajuste reducido: con la línea del descuento lleva las cifras; sin ella, el texto general. */
function textoDeSaldo(
  codigo: string,
  aviso: Pick<AvisoDeRecibo, 'clase' | 'causa'>,
  linea: LineaDeRecibo | undefined,
): string | null {
  if (codigo === 'ajuste_reducido_al_limite_legal') return textoDelAjusteReducido(aviso, linea);
  if (codigo !== 'saldo_de_deuda_sin_cubrir') return null;
  const delAjuste = aviso.causa === 'ajustado_por_la_empresa' ? textoDelSaldoAjustado(aviso, linea) : null;
  return delAjuste ?? textoDelSaldoSinCubrir(aviso);
}

/** Con dos órdenes hay dos avisos iguales: el expediente dice de cuál se habla. */
const textoConExpediente = (codigo: string, { expediente }: Pick<AvisoDeRecibo, 'expediente'>): string | null =>
  expediente ? `Expediente ${expediente}. ${TEXTOS[codigo]?.texto}` : null;

const LO_QUE_FALTA: Record<string, string> = {
  dpi: 'Falta su DPI. Complételo',
  nacimiento: 'Falta su fecha de nacimiento. Complételo',
  dpi_nacimiento: 'Faltan su DPI y su fecha de nacimiento. Complételos',
};

/** Dice solo el dato que falta; las planillas calculadas antes no lo traen y muestran el texto general. */
function textoDeLoQueFalta(codigo: string, detalle: string | null | undefined): string | null {
  const falta = codigo === 'datos_incompletos' && detalle ? LO_QUE_FALTA[detalle] : undefined;
  return falta ? `${falta} desde su ficha y vuelva a calcular.` : null;
}

/** Los avisos que dicen la fecha: la del asueto o el primer día de incapacidad, y la de la falta que quita el séptimo. */
const textoConFecha = (codigo: string, aviso: { detalle?: string | null; monto?: string | undefined }) =>
  textoDelDescanso(codigo, aviso) ?? textoDelSeptimo(codigo, aviso);

/** El texto que depende de los datos del aviso: la cuota que paga la empresa, el faltante de la cuota del mes o un saldo; `null` si rige el general. */
function textoPropio(
  codigo: string,
  aviso: Pick<AvisoDeRecibo, 'clase' | 'causa' | 'monto' | 'expediente'> & { detalle?: string | null },
  linea: LineaDeRecibo | undefined,
): string | null {
  return (
    textoDeLoQueFalta(codigo, aviso.detalle) ??
    textoConExpediente(codigo, aviso) ??
    textoDeLaCuota(codigo, aviso) ??
    textoDelFaltanteDeLaCuota(codigo, aviso) ??
    textoDeComplemento(codigo, aviso) ??
    textoConFecha(codigo, aviso) ??
    textoDeSaldo(codigo, aviso, linea)
  );
}

/**
 * El texto de un aviso; con `saldo_de_deuda_sin_cubrir` o `ajuste_reducido_al_limite_legal` dice de qué clase de saldo se
 * trata y por qué quedó, con las cifras de la línea del recibo cuando se pasan las líneas (`aviso.detalle` es el descuento).
 */
export function textoDeAvisoDeRecibo(
  codigo: string,
  aviso?: Pick<AvisoDeRecibo, 'clase' | 'causa' | 'monto' | 'expediente'> & { detalle?: string | null },
  lineas: readonly LineaDeRecibo[] = [],
): string {
  const linea = aviso?.detalle
    ? lineas.find(({ descuentoProgramadoId }) => descuentoProgramadoId === aviso.detalle)
    : undefined;
  const propio = aviso === undefined ? null : textoPropio(codigo, aviso, linea);
  return propio ?? TEXTOS[codigo]?.texto ?? codigo.replaceAll('_', ' ');
}

export function gravedadDeAviso(codigo: string): Gravedad {
  return TEXTOS[codigo]?.gravedad ?? 'revisar';
}

/** Un aviso con las personas a quienes alcanza en la planilla. */
export interface AvisoAgrupado {
  codigo: string;
  texto: string;
  gravedad: Gravedad;
  /** `notas`: de cada aviso suyo que las tenga (la fecha y el monto de la falta). */
  personas: { reciboId: string; nombre: string; notas?: string[] }[];
}

const RANGO: Record<Gravedad, number> = { destacado: 0, revisar: 1, informativo: 2 };

/** Un aviso por cada embargo, deuda o semana repite el código en un recibo: la persona se nombra una sola vez. */
function anotarPersona(grupo: AvisoAgrupado, recibo: Recibo, nota: string | null): void {
  let persona = grupo.personas.find((p) => p.reciboId === recibo.id);
  if (!persona) {
    persona = { reciboId: recibo.id, nombre: recibo.nombreDelTrabajador };
    grupo.personas.push(persona);
  }
  if (nota) (persona.notas ??= []).push(nota);
}

/** Junta los avisos de todos los recibos por código: primero los que hay que revisar, luego los informativos. */
export function agruparAvisos(recibos: Recibo[]): AvisoAgrupado[] {
  const porCodigo = new Map<string, AvisoAgrupado>();
  for (const recibo of recibos) {
    for (const aviso of recibo.avisos) {
      const grupo = porCodigo.get(aviso.codigo) ?? {
        codigo: aviso.codigo,
        texto: textoDeAvisoDeRecibo(aviso.codigo),
        gravedad: gravedadDeAviso(aviso.codigo),
        personas: [],
      };
      anotarPersona(grupo, recibo, notaDelSeptimo(aviso.codigo, aviso));
      porCodigo.set(aviso.codigo, grupo);
    }
  }
  const orden = (a: AvisoAgrupado, b: AvisoAgrupado) =>
    RANGO[a.gravedad] - RANGO[b.gravedad] || a.texto.localeCompare(b.texto, 'es');
  return [...porCodigo.values()].sort(orden);
}

/** Cuántos recibos tienen algún aviso que hay que revisar. */
export function recibosPorRevisar(recibos: Recibo[]): number {
  return recibos.filter((r) => r.avisos.some((a) => gravedadDeAviso(a.codigo) !== 'informativo')).length;
}
