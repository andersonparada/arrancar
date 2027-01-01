/** Qué hacer en cada minuto de la carnicería (§7 de `PRODUCCION-VARIOS.md`). */
import { COSTOS_DEL_CHICHARRON, COSTOS_DEL_DESPIECE, MERMA_EN_VIVO } from '../carniceria/comprobar.js';
import {
  CAJERA_DE_LA_CARNICERIA,
  CATEGORIAS,
  codigos,
  CORTE_DE_LA_CARNICERIA,
  costoDeLaCanal,
  DESPIECES,
  DUENO_DE_LA_CARNICERIA,
  FALTA_EN_VIVO,
  FIADO_EN_VIVO,
  LIMITE_DEL_COMEDOR,
  MOLIDA_DANADA,
  VENTA_DE_CHICHARRON,
  precioDe,
  ARTICULOS,
  type CodigoDeArticulo,
} from '../carniceria/datos.js';
import { librasDeUnMonto } from '../carniceria/dinero.js';
import { quetzales } from './formato.js';
import { ELEGIR_MOTIVO } from './motivo.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';

export type HayEnBodega = (codigo: CodigoDeArticulo) => number;

export interface CifrasParaLosMinutos {
  hay: HayEnBodega;
  /** Lo que hay recién cargado, ya escrito. */
  cifras: string[];
}

const pesosDe = (clave: 'res' | 'chicharron'): string =>
  codigos(DESPIECES[clave].sale)
    .map((codigo) => {
      const danada = codigo === 'MOLIDA' ? MOLIDA_DANADA : 0;
      return `${DESPIECES[clave].sale[codigo]! - danada} de ${ARTICULOS[codigo].nombre.toLowerCase()}`;
    })
    .join(', ');

const COSTOS = { res: COSTOS_DEL_DESPIECE.res, chicharron: COSTOS_DEL_CHICHARRON };

/** «lomos Q1,496.69 (Q33.26 la libra)»: el total de cada corte y lo que cuesta cada libra de él. */
function costoPorCorte(clave: 'res' | 'chicharron', cortes: readonly CodigoDeArticulo[]): string {
  const partes = cortes.map((codigo) => {
    const total = Math.round(Number((COSTOS[clave] as Record<string, string>)[codigo]) * 100);
    const porLibra = Math.round(total / DESPIECES[clave].sale[codigo]!);
    return `${ARTICULOS[codigo].nombre.toLowerCase()} ${quetzales(total)} (${quetzales(porLibra)} la libra)`;
  });
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

const elDespiece = (cifras: string[]): Minuto => ({
  ...{ minutos: '0–3', usuario: CORTE_DE_LA_CARNICERIA, titulo: 'Quien corta anota los pesos en el celular' },
  pasos: [
    `Vaya a ${menu('hiceUnLote')} y elija la receta del despiece de canal de res.`,
    `En la canal, toque el botón «Se acabó: usar», el de las ${DESPIECES.res.tanda} libras.`,
    `Escriba ${pesosDe('res')}.`,
    `Toque el nombre de la molida y en «Se dañó una parte» ponga ${MOLIDA_DANADA}. Como causa elija «Accidente que no se pudo evitar» (se cayó al piso). Si fue un descuido, es «Otra cosa (descuido, mala preparación…)». Toque «Guardar lote».`,
  ],
  cifras,
  decir: 'Quien corta solo pesa: no ve ni un quetzal.',
});

const elDueno: Minuto = {
  ...{ minutos: '3–4', usuario: DUENO_DE_LA_CARNICERIA, titulo: 'El dueño aprueba y ve el costo' },
  pasos: [
    `Vaya a ${menu('ajustes')}, abra el ajuste del lote y toque «Aprobar».`,
    `Vaya a ${menu('lotes')} y abra el despiece de hoy.`,
  ],
  cifras: [
    `De ${DESPIECES.res.tanda} libras se aprovecha el 94.8 %. La canal costó ${quetzales(costoDeLaCanal('res'))} sin IVA.`,
    `Costo: ${costoPorCorte('res', ['LOMO', 'PRIMERA', 'MOLIDA', 'COSTILLA'])}.`,
  ],
  decir: 'Lo dañado lo anota uno y lo aprueba otro.',
};

const elChicharron: Minuto = {
  ...{ minutos: '4–5', usuario: CORTE_DE_LA_CARNICERIA, titulo: 'El tocino pasa a chicharrón y manteca' },
  pasos: [
    `Vaya a ${menu('hiceUnLote')} y elija la receta de chicharrón y manteca.`,
    `Toque «Se acabó: usar» (las ${DESPIECES.chicharron.tanda} libras), escriba ${pesosDe('chicharron')} y toque «Guardar lote».`,
  ],
  cifras: [`Costo: ${costoPorCorte('chicharron', ['CHICHARRON', 'MANTECA'])}.`],
};

const laVenta: Minuto = {
  ...{
    minutos: '5–6',
    usuario: CAJERA_DE_LA_CARNICERIA,
    titulo: `“Deme ${quetzales(VENTA_DE_CHICHARRON)} de chicharrón”`,
  },
  pasos: [
    `Vaya a ${menu('turnos')}, toque «Abrir turno», elija la «Caja» de la carnicería y ponga Q100 de «Fondo inicial».`,
    `Vaya a ${menu('mostrador')}. Bajo el chicharrón toque «Por monto (Q)», ponga ${VENTA_DE_CHICHARRON / 100} en «¿Cuánto dinero? (Q)» y toque «Agregar».`,
    `Toque «Cobrar». ${ELEGIR_MOTIVO}`,
  ],
  cifras: [
    `${librasDeUnMonto(VENTA_DE_CHICHARRON, precioDe('CHICHARRON'))} libras · ${quetzales(VENTA_DE_CHICHARRON)}.`,
  ],
};

const porMontoDeChicharron = (centavos: number): string =>
  `Vaya a ${menu('mostrador')}, bajo el chicharrón toque «Por monto (Q)», ponga ${centavos / 100} y toque «Agregar»; toque «Cobrar».`;

const elFiado: Minuto = {
  ...{ minutos: '6–7', usuario: CAJERA_DE_LA_CARNICERIA, titulo: 'Fiar, con límite' },
  pasos: [
    `${porMontoDeChicharron(FIADO_EN_VIVO.cabe)} En «Cómo paga» elija «Crédito», toque «Elegir cliente», busque Fonda Madrugada, elija el motivo de control y toque «Vender al crédito».`,
    `${porMontoDeChicharron(FIADO_EN_VIVO.pasa)} Repita lo anterior: sale «Autorizar el crédito». El dueño escribe su usuario y contraseña si quiere dejarlo pasar; si no, cierre la ventana y quite la venta.`,
  ],
  cifras: [
    `El comedor tiene un límite de ${quetzales(LIMITE_DEL_COMEDOR)}: ${quetzales(FIADO_EN_VIVO.cabe)} caben y ${quetzales(FIADO_EN_VIVO.pasa)} más ya no.`,
  ],
  decir: 'La cajera fía sola hasta el límite de cada cliente; de ahí en adelante decide el dueño.',
};

/** Lo que se escribe al contar: lo que hay, con lo que salió del despiece de hoy, y una libra menos de molida. */
function loContado(hay: HayEnBodega): string {
  return codigos(DESPIECES.res.sale)
    .filter((codigo) => ARTICULOS[codigo].categoria === 'res')
    .map((codigo) => {
      const dano = codigo === 'MOLIDA' ? MOLIDA_DANADA + FALTA_EN_VIVO : 0;
      return `${ARTICULOS[codigo].nombre.toLowerCase()} ${hay(codigo) + DESPIECES.res.sale[codigo]! - dano}`;
    })
    .join(', ');
}

const elConteo = (hay: HayEnBodega): Minuto => ({
  ...{ minutos: '7–10', usuario: CAJERA_DE_LA_CARNICERIA, titulo: 'El conteo de vitrina' },
  pasos: [
    `Vaya a ${menu('conteos')}, toque «Abrir inventario físico», elija la «Bodega» y en «Categoría» ${CATEGORIAS.res}; toque «Abrir y empezar a contar».`,
    `Cuente cada corte y toque «Anotar»: ${loContado(hay)}.`,
    'Toque «Cerrar» y luego «Cerrar el inventario».',
    `Entre como \`${DUENO_DE_LA_CARNICERIA}\`, vaya a ${menu('ajustes')}, abra el ajuste del conteo y toque «Aprobar».`,
    'En el ajuste, la merma normal sale «IVA por confirmar con su contador» y el faltante, «Requiere factura».',
  ],
  cifras: [
    `De la libra que falta de molida, ${-MERMA_EN_VIVO.merma_normal} es merma normal (el 2 % de lo vendido desde el conteo anterior) y ${-MERMA_EN_VIVO.sin_causa_exceptuada} queda como faltante.`,
  ],
  decir:
    'En el régimen general, la merma solo se separa con el dictamen de un experto. El de esta demo es de ejemplo y no sirve ante la SAT.',
});

export const minutosDeLaCarniceria = ({ hay, cifras }: CifrasParaLosMinutos): Minuto[] => [
  elDespiece(cifras),
  elDueno,
  elChicharron,
  laVenta,
  elFiado,
  elConteo(hay),
];
