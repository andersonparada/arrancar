/** Qué hacer en cada minuto de la quesería (§7 de `PRODUCCION-VARIOS.md`). */
import { COSTOS_DEL_CASO_F, COSTOS_CON_FLETE } from '../queseria/comprobar.js';
import { cuentaDelCasoF } from '../queseria/cuenta.js';
import { CASO_F, FLETE, QUESO_DANADO, VENTA_POR_MONTO } from '../queseria/datos.js';
import { quetzales } from './formato.js';
import { ELEGIR_MOTIVO } from './motivo.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';

const LIBRAS_DE_Q25 = '1.1364';

function laTina(usuario: string, cifras: string[]): Minuto {
  const { venta, leche, impuesto, queda, litrosPorLibraDeQueso } = cuentaDelCasoF();
  const quesoPorLibra = Math.round((Number(COSTOS_DEL_CASO_F.QUESO) * 100) / CASO_F.QUESO);
  return {
    ...{ minutos: '0–3', usuario, titulo: 'De la leche al queso' },
    pasos: [
      `Vaya a ${menu('hiceUnLote')} y elija la receta de queso, crema y suero.`,
      'En la leche, toque el botón «Se acabó: usar», el de los 100 litros.',
      `Escriba ${CASO_F.QUESO - QUESO_DANADO} de queso, ${CASO_F.CREMA} de crema y ${CASO_F.SUERO} de suero.`,
      `Toque el nombre del queso y en «Se dañó una parte» ponga ${QUESO_DANADO}; elija por qué. Toque «Guardar lote».`,
    ],
    cifras: [
      ...cifras,
      `Salen ${CASO_F.QUESO} libras de queso de 100 litros: ${litrosPorLibraDeQueso} litros por libra, a ${quetzales(quesoPorLibra)} la libra.`,
      `Costo: queso Q${COSTOS_DEL_CASO_F.QUESO}, crema Q${COSTOS_DEL_CASO_F.CREMA} y suero Q${COSTOS_DEL_CASO_F.SUERO}.`,
      `A los precios del ejemplo se venderían ${quetzales(venta)}. Menos la leche, ${quetzales(leche)}, y el 5 %, ${quetzales(impuesto)}, quedan ${quetzales(queda)} antes de otros gastos.`,
    ],
    decir: 'Usted escribe lo que salió; el costo de cada cosa lo saca el programa.',
  };
}

const laPerdida = (usuario: string): Minuto => ({
  ...{ minutos: '3–4', usuario, titulo: 'La libra dañada' },
  pasos: ['En el lote guardado toque «Aprobar ahora», escriba el motivo y apruebe.'],
  decir: 'Usted sola aprueba su pérdida, porque es la dueña. Un empleado no podría aprobar la suya.',
});

const laVenta = (usuario: string): Minuto => ({
  ...{ minutos: '4–7', usuario, titulo: `“Deme ${quetzales(VENTA_POR_MONTO)} de queso”` },
  pasos: [
    `Vaya a ${menu('turnos')}, toque «Abrir turno», elija la «Caja» de la quesería y ponga Q100 de «Fondo inicial».`,
    `Vaya a ${menu('mostrador')}. Bajo el queso toque «Por monto (Q)», ponga 25 en «¿Cuánto dinero? (Q)» y toque «Agregar».`,
    `Toque «Cobrar». ${ELEGIR_MOTIVO}`,
  ],
  cifras: [`${LIBRAS_DE_Q25} libras · ${quetzales(VENTA_POR_MONTO)}. Sale del queso que vence primero.`],
});

const elFlete = (usuario: string): Minuto => ({
  ...{ minutos: '7–10', usuario, titulo: 'Llega el cobro del flete de la leche' },
  pasos: [
    `Vaya a ${menu('movimientos')} y toque «Costo adicional».`,
    `En «Monto (Q)» ponga ${FLETE / 100}; elija «Otro documento (DUCA, póliza)» y en «Documento que lo respalda» escriba Recibo del fletero.`,
    'Marque la leche recibida hoy y toque «Registrar costo adicional».',
    `Vaya a ${menu('costosDeProduccion')} y toque «Poner al día».`,
  ],
  cifras: [
    `El queso pasa de Q${COSTOS_DEL_CASO_F.QUESO} a Q${COSTOS_CON_FLETE.QUESO} y la crema de Q${COSTOS_DEL_CASO_F.CREMA} a Q${COSTOS_CON_FLETE.CREMA}. El suero no cambia.`,
  ],
  decir: 'Si un gasto llega tarde, el costo se corrige solo, también de lo que ya vendió.',
});

export const minutosDeLaQueseria = (cifras: string[], usuario: string): Minuto[] => [
  laTina(usuario, cifras),
  laPerdida(usuario),
  laVenta(usuario),
  elFlete(usuario),
];
