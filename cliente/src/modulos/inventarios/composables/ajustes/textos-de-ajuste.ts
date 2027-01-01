import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CausaDeAjuste, EstadoDeAjuste } from '../../servicios/ajustes.api';
import type { EdicionDeAjuste } from './edicion-de-ajuste';

/** Cómo se llama cada causa en pantalla; la de faltante dice qué documento respalda y la de sobrante, qué corrige. */
export const ETIQUETAS_DE_CAUSA_DE_AJUSTE: Record<CausaDeAjuste, string> = {
  perecedero_o_vencimiento: 'Perecedero o vencido',
  caso_fortuito: 'Caso fortuito (incendio, inundación…)',
  robo_o_hurto: 'Robo o hurto',
  sin_causa_exceptuada: 'Otra pérdida, sin causa que la exceptúe',
  merma_normal: 'Merma normal',
  sobrante: 'Sobrante',
  error_de_registro: 'Error de registro (una salida de más)',
};

export const ETIQUETAS_DE_ESTADO_DE_AJUSTE: Record<EstadoDeAjuste, string> = {
  por_aprobar: 'Por aprobar',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  anulado: 'Anulado',
};

/** El color de la insignia de cada estado: lo que espera acción llama la atención. */
export const TONO_DE_ESTADO_DE_AJUSTE: Record<EstadoDeAjuste, 'campo' | 'trigo' | 'tierra' | 'rojo'> = {
  por_aprobar: 'trigo',
  aprobado: 'campo',
  rechazado: 'rojo',
  anulado: 'tierra',
};

/** Las causas que la ley del IVA exceptúa cuando hay soporte; la marca «Requiere factura» la pone el servidor. */
export const esCausaExceptuada = (causa: CausaDeAjuste): boolean =>
  causa === 'perecedero_o_vencimiento' || causa === 'caso_fortuito' || causa === 'robo_o_hurto';

/** Lo que ayuda a elegir la causa, mostrado debajo del selector. */
export const AYUDA_DE_CAUSA: Partial<Record<CausaDeAjuste, string>> = {
  perecedero_o_vencimiento:
    'Para quedar «con soporte» lleva el acta de un auditor de la SAT o un acta notarial. Anote su número y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».',
  caso_fortuito:
    'Para quedar «con soporte» lleva un acta notarial. Anote su número y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».',
  robo_o_hurto:
    'Para quedar «con soporte» lleva la certificación de la denuncia ratificada y, si estaba asegurado, la liquidación de la aseguradora, en un solo PDF. Anote su número y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».',
  sin_causa_exceptuada:
    'En el régimen general del IVA esta pérdida se factura, aunque tenga acta: queda marcada «Requiere factura».',
  error_de_registro:
    'Corrige una salida que se registró de más. Solo se corrigen salidas de un mes ya cerrado; si su mes sigue abierto, anúlela y regístrela bien.',
};

const FRASE_DE_IVA = 'En el régimen general del IVA';

/** La ayuda de la causa; sin débito fiscal se calla lo que habla del IVA. */
export function ayudaDeCausa(causa: CausaDeAjuste, conIva: boolean): string | undefined {
  const texto = AYUDA_DE_CAUSA[causa];
  if (conIva || !texto) return texto;
  return texto.split(FRASE_DE_IVA)[0]!.trim() || undefined;
}

/** La ayuda del número del acta o la denuncia de un faltante. */
export function ayudaDelNumeroDeSoporte(conIva: boolean): string {
  const iva = conIva
    ? ` ${FRASE_DE_IVA}, un faltante por vencimiento, caso fortuito o robo que se aprueba sin soporte queda marcado «Requiere factura».`
    : '';
  return `Con el número y el archivo, el faltante queda «con soporte»; si falta uno, «sin soporte».${iva} Puede escribirlo ahora o después, en la ficha, mientras el ajuste espera su aprobación.`;
}

export const AVISO_SIN_DATOS_FISCALES =
  'La empresa no tiene datos fiscales: se asumió el régimen general del IVA. Complételos para que los avisos sean exactos.';

export const AYUDA_DE_MOTIVO = 'Queda registrado en la auditoría. No escriba DPI ni datos personales.';

export const AYUDA_DE_OTRA_PERSONA =
  'Lo hace otra persona, no quien registró el ajuste, salvo que la empresa permita aprobar lo propio o que usted sea el dueño nombrado de la empresa.';

/** El código con que el servidor pide el motivo al dueño que aprueba lo que él mismo registró. */
export const PIDE_MOTIVO_PARA_APROBAR = 'motivo_para_aprobar_lo_propio';

export const RESUMEN_DE_APROBAR_LO_PROPIO =
  'Usted registró este ajuste y lo aprueba como dueño, sin otra persona: el inventario cambia y queda registrado así.';

/** Cómo arreglar la causa de un faltante ya aprobado: en la línea aprobada no se cambia. */
export function pasosDeCausaEquivocada(conIva: boolean): string[] {
  return [
    'Con el mes abierto, anule el ajuste y regístrelo de nuevo.',
    'Con el mes cerrado haga dos registros: un «Error de registro» por toda la cantidad y un faltante nuevo igual, con su causa y su soporte, y anote en la observación a cuál reemplaza. El error de registro solo no basta.',
    ...(conIva ? ['El IVA sigue siendo del mes en que se descubrió el faltante.'] : []),
    'Si el faltante es de un año anterior, revíselo con su contador.',
  ];
}

const lineas = (n: number) => (n === 1 ? '1 línea' : `${n} líneas`);

/**
 * Lo que va a pasar al guardar, para confirmarlo. Si la empresa pide aprobación, nada se mueve todavía; la respuesta
 * del servidor dice después si quedó aprobado.
 */
export function resumenDeAjuste(edicion: EdicionDeAjuste, bodega: string): string {
  const faltantes = edicion.lineas.filter((linea) => linea.tipo === 'faltante').length;
  const sobrantes = edicion.lineas.length - faltantes;
  const partes = [faltantes && `${faltantes} de faltante`, sobrantes && `${sobrantes} de sobrante`].filter(Boolean);
  return `Se registrará un ajuste con ${lineas(edicion.lineas.length)} (${partes.join(' y ')}) en «${bodega}» con fecha ${formatearFecha(edicion.fecha)}. Si la empresa pide aprobación, el inventario no cambia hasta que se apruebe; podrá adjuntar actas y denuncias mientras espera.`;
}

/** Lo que pasa al aprobar un ajuste: el inventario cambia y el costo se calcula con el método de la empresa. */
export const RESUMEN_DE_APROBACION =
  'Al aprobar, el inventario cambia: los faltantes salen al costo del método de costeo y los sobrantes entran con su costo de referencia. Cuando el mes está cerrado, no se puede aprobar.';

export const RESUMEN_DE_RECHAZO =
  'El ajuste se rechaza y el inventario no cambia. Quien lo registró verá el motivo; si hace falta, deberá registrar uno nuevo.';

export const RESUMEN_DE_ANULACION =
  'Se anulará el ajuste y su documento: el inventario vuelve a como estaba y el costo se recalcula desde su fecha. Solo se puede en un mes abierto.';

/** Los tipos que acepta el servidor para un soporte: PDF o foto. */
export const TIPOS_DE_SOPORTE = 'application/pdf,image/jpeg,image/png';
