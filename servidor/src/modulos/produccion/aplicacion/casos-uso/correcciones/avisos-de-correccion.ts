import { cruzaUnCorteSemestral, type AvisoDeCorreccion, type CodigoDeAviso } from '../../../dominio/correccion.js';
import type { ConteosRevisados } from '../../puertos/entorno-de-correcciones.js';
import type { LineaCalculada } from './calcular-correccion.js';

export interface DatosDeLosAvisos {
  lineas: readonly LineaCalculada[];
  conteos: ConteosRevisados;
  fechaDelLote: string;
  /** La de hoy: lo informado a la SAT al corte se mira entre el lote y hoy, sea cual sea la fecha de aplicación. */
  hoy: string;
  tieneBoleta: boolean;
  /** Quien mira anotó el lote. */
  anotoElLote: boolean;
}

const nombres = (lineas: readonly LineaCalculada[]) => lineas.map((l) => `«${l.nombre}»`).join(', ');

function deLosPesos(lineas: readonly LineaCalculada[]): [CodigoDeAviso, string][] {
  const bajan = lineas.filter((l) => l.diferencia < 0n);
  const suben = lineas.filter((l) => l.diferencia > 0n);
  if (!bajan.length) return [];
  const merma: [CodigoDeAviso, string] = [
    'baja_el_peso',
    `Baja ${nombres(bajan)}. Confirme que fue un error de peso y no una pérdida; si fue pérdida, rechácela y anótela como pérdida.`,
  ];
  if (!suben.length) return [merma];
  return [merma, ['cambia_entre_productos', `Baja ${nombres(bajan)} y sube ${nombres(suben)}.`]];
}

function deLosConteos({ conteos, lineas }: DatosDeLosAvisos): [CodigoDeAviso, string][] {
  const avisos: [CodigoDeAviso, string][] = [];
  const conAjustes = lineas.filter((l) => conteos.articulosConAjustes.includes(l.articuloId));
  if (conAjustes.length) {
    avisos.push([
      'ajustes_posteriores',
      `Después del lote ya se anotó una diferencia de ${nombres(conAjustes)}. Confirme que no es la misma.`,
    ]);
  }
  for (const c of conteos.conteosAnulados) {
    const articulo = lineas.find((l) => l.articuloId === c.articuloId)?.nombre ?? '';
    avisos.push([
      'conteo_anulado',
      `El conteo n.º ${c.numero} del ${c.fecha} se anuló («${c.motivo}») con «${articulo}» ya contado: ${c.contado}, y se esperaba ${c.esperado}.`,
    ]);
  }
  return avisos;
}

/** Lo facturado no se toca: quien aprueba sabe que quedó calculado con el costo anterior (J7). */
function deLoFacturado({ conteos, lineas }: DatosDeLosAvisos): [CodigoDeAviso, string][] {
  const facturados = lineas.filter((l) => conteos.articulosYaFacturados.includes(l.articuloId));
  if (!facturados.length) return [];
  const texto = `Ya se facturó un faltante, retiro o donación de ${nombres(facturados)} con el costo anterior. Consulte a su contador.`;
  return [['salida_facturada', texto]];
}

/** Lo que ve quien aprueba antes de decidir; ningún texto lleva montos. */
export function avisosDeLaCorreccion(datos: DatosDeLosAvisos): AvisoDeCorreccion[] {
  const avisos = [...deLosPesos(datos.lineas), ...deLosConteos(datos), ...deLoFacturado(datos)];
  if (!datos.tieneBoleta) avisos.push(['sin_boleta', 'Sin boleta: lea cómo se comprobó el peso.']);
  if (datos.anotoElLote) avisos.push(['anoto_el_lote', 'Usted anotó este lote.']);
  if (cruzaUnCorteSemestral(datos.fechaDelLote, datos.hoy)) {
    avisos.push(['corte_semestral', 'Puede cambiar lo ya informado a la SAT. Consulte a su contador.']);
  }
  return avisos.map(([codigo, texto]) => ({ codigo, texto }));
}
