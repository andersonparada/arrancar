import { mensajeDeSaldosFueraDeLaApertura } from '../../../dominio/hechos/saldos-de-bodega-en-la-apertura.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { InicioContable } from '../../../dominio/inicio.js';

/** Sale en cualquier mes mientras el inicio no tenga la apertura armada: nada más avisa que falta hacerlo. */
export function hallazgoDeAperturaSinArmar(inicio: InicioContable): HallazgoDeCierre[] {
  if (inicio.tieneLaAperturaArmada) return [];
  return [
    {
      codigo: 'apertura_sin_armar',
      nivel: 'aviso',
      mensaje:
        'La apertura de la contabilidad no está armada: los saldos iniciales de los módulos no están en la ' +
        'contabilidad. Se arma al cerrar la carga inicial o, si ya está cerrada, en «Inicio de la contabilidad», con ' +
        '«Armar las aperturas». Hágalo antes de cerrar el mes en que empieza la contabilidad.',
    },
  ];
}

/** Con la apertura armada sin Inventarios, los saldos de bodega no están en los libros: pide motivo. */
export function hallazgoDeSaldosFueraDeLaApertura(cantidad: number): HallazgoDeCierre[] {
  if (cantidad === 0) return [];
  return [
    {
      codigo: 'saldos_de_bodega_fuera_de_la_apertura',
      nivel: 'pide_motivo',
      mensaje: mensajeDeSaldosFueraDeLaApertura(cantidad),
    },
  ];
}
