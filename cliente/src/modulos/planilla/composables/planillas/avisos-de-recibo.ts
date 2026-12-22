import type { Recibo } from '../../servicios/planillas.api';
import { TEXTOS_DE_AVISOS_DE_EMBARGOS, type Gravedad, type TextoDeAviso } from './avisos-de-embargos';
import { TEXTOS_DE_FINIQUITO } from './avisos-de-finiquito';

/** Lo que dice cada aviso del cálculo y qué hacer; un código que no se conoce se muestra tal cual. */
const TEXTOS: Record<string, TextoDeAviso> = {
  ...TEXTOS_DE_AVISOS_DE_EMBARGOS,
  salario_bajo_el_minimo: {
    texto:
      'Gana menos del mínimo de ley. Corrija el salario de la persona; si es correcto, al aprobar se le pedirá el motivo solo si la empresa lo exige.',
    gravedad: 'revisar',
  },
  dias_sin_dpi_excedidos: {
    texto:
      'Lleva más días sin DPI de los permitidos. Pídale el DPI y complete sus datos; si sigue pendiente, al aprobar se le pedirá el motivo solo si la empresa lo exige.',
    gravedad: 'revisar',
  },
  localidad_sin_departamento: {
    texto: 'Su localidad no tiene departamento, así que no se pudo comparar con el mínimo. Complete la localidad.',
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
  sin_igss: { texto: 'No está afiliado al IGSS: no lleva cuotas.', gravedad: 'informativo' },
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
  cuota_laboral_asumida: {
    texto:
      'Parte de la cuota laboral del IGSS no cupo en el recibo: la paga la empresa (Acuerdo 1421, art. 6) y no se le cobra después a la persona.',
    gravedad: 'revisar',
  },
  jornalero_sin_dias: { texto: 'No devengó días: no tiene recibo.', gravedad: 'informativo' },
  ...TEXTOS_DE_FINIQUITO,
};

export function textoDeAvisoDeRecibo(codigo: string): string {
  return TEXTOS[codigo]?.texto ?? codigo.replaceAll('_', ' ');
}

export function gravedadDeAviso(codigo: string): Gravedad {
  return TEXTOS[codigo]?.gravedad ?? 'revisar';
}

/** Un aviso con las personas a quienes alcanza en la planilla. */
export interface AvisoAgrupado {
  codigo: string;
  texto: string;
  gravedad: Gravedad;
  personas: { reciboId: string; nombre: string }[];
}

const RANGO: Record<Gravedad, number> = { destacado: 0, revisar: 1, informativo: 2 };

/** Los avisos del recibo y, si la empresa asumió parte de la cuota laboral, el que lo explica. */
export function avisosDelRecibo(recibo: Recibo): { codigo: string }[] {
  const asumida = recibo.lineas.some((linea) => linea.naturaleza === 'igss_laboral_asumida');
  return asumida ? [...recibo.avisos, { codigo: 'cuota_laboral_asumida' }] : recibo.avisos;
}

/** Junta los avisos de todos los recibos por código: primero los que hay que revisar, luego los informativos. */
export function agruparAvisos(recibos: Recibo[]): AvisoAgrupado[] {
  const porCodigo = new Map<string, AvisoAgrupado>();
  for (const recibo of recibos) {
    for (const aviso of avisosDelRecibo(recibo)) {
      const grupo = porCodigo.get(aviso.codigo) ?? {
        codigo: aviso.codigo,
        texto: textoDeAvisoDeRecibo(aviso.codigo),
        gravedad: gravedadDeAviso(aviso.codigo),
        personas: [],
      };
      grupo.personas.push({ reciboId: recibo.id, nombre: recibo.nombreDelTrabajador });
      porCodigo.set(aviso.codigo, grupo);
    }
  }
  const orden = (a: AvisoAgrupado, b: AvisoAgrupado) =>
    RANGO[a.gravedad] - RANGO[b.gravedad] || a.texto.localeCompare(b.texto, 'es');
  return [...porCodigo.values()].sort(orden);
}

/** Cuántos recibos tienen algún aviso que hay que revisar. */
export function recibosPorRevisar(recibos: Recibo[]): number {
  return recibos.filter((r) => avisosDelRecibo(r).some((a) => gravedadDeAviso(a.codigo) !== 'informativo')).length;
}
