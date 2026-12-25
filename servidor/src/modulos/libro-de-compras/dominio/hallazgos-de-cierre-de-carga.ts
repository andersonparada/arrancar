import type { HallazgoDeCierre } from '../../core/contratos/empresas.contratos.js';
import { aDdMmAaaa } from './avisos-de-fecha-de-inicio.js';

/** `aaaa-mm-dd`, de una fecha que ya viene validada por Empresas. */
const PARTES_DE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

const aviso = (codigo: string, mensaje: string): HallazgoDeCierre => ({
  codigo,
  nivel: 'aviso',
  mensaje,
  registro: null,
});

/** Las compras emitidas antes del inicio pueden estar también en el libro del sistema anterior; `null` sin ninguna. */
export function hallazgoDeComprasAnteriores(cantidad: number, fechaDeInicio: string): HallazgoDeCierre | null {
  if (cantidad === 0) return null;
  const [registradas, revise, contar] =
    cantidad === 1
      ? ['Hay 1 documento de compra registrado que se emitió', 'no esté también', 'contarlo']
      : [`Hay ${cantidad} documentos de compra registrados que se emitieron`, 'no estén también', 'contarlos'];
  return {
    ...aviso(
      'compras_anteriores_al_inicio',
      `${registradas} antes de la fecha de inicio (${aDdMmAaaa(fechaDeInicio)}). Revise que ${revise} en el ` +
        `libro de compras del sistema anterior, para no ${contar} dos veces.`,
    ),
    destino: { ruta: '/libro-de-compras/documentos', texto: 'Ver los documentos de compra' },
  };
}

/** Si la fecha de inicio no es día 1, las compras anteriores de ese mes no están en el libro de Arrancar. */
export function hallazgoDeMesPartido(fechaDeInicio: string): HallazgoDeCierre | null {
  const [, anio, mes, dia] = PARTES_DE_FECHA.exec(fechaDeInicio) ?? [];
  if (!anio || !mes || !dia || Number(dia) === 1) return null;
  return aviso(
    'mes_partido',
    `El mes de ${mes}/${anio} queda partido: las compras del 1 al ${Number(dia) - 1} no están en el Libro de ` +
      'compras de Arrancar; la declaración de ese mes debe sumarlas.',
  );
}
