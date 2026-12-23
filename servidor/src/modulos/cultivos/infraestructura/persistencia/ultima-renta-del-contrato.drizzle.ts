import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ultimoArticuloEntregado, type EntregaDeRenta } from '../../dominio/ultima-renta-entregada.js';
import { ajustesDeRentaAlCerrar } from './ajustes-de-renta-al-cerrar.tablas.js';
import { asignaciones } from './asignaciones.tablas.js';
import { cierresDeCiclo } from './cierres-de-ciclo.tablas.js';

async function devengos(contratoId: string): Promise<EntregaDeRenta[]> {
  const filas = await transaccionEnCurso()
    .select({
      cicloId: asignaciones.cicloId,
      articuloId: asignaciones.articuloId,
      fecha: asignaciones.mes,
      cantidad: asignaciones.cantidad,
      registradaEn: asignaciones.creadoEn,
    })
    .from(asignaciones)
    .where(
      and(
        eq(asignaciones.contratoId, contratoId),
        eq(asignaciones.estado, 'vigente'),
        eq(asignaciones.origen, 'renta_en_especie'),
      ),
    );
  // El `check` de la renta garantiza artículo, mes y cantidad.
  return filas.map((fila) => ({ ...(fila as Omit<EntregaDeRenta, 'delCierre'>), delCierre: false }));
}

async function ajustes(contratoId: string): Promise<EntregaDeRenta[]> {
  const filas = await transaccionEnCurso()
    .select({
      cicloId: ajustesDeRentaAlCerrar.cicloId,
      articuloId: ajustesDeRentaAlCerrar.articuloId,
      fecha: cierresDeCiclo.fecha,
      cantidad: ajustesDeRentaAlCerrar.cantidad,
      registradaEn: ajustesDeRentaAlCerrar.creadoEn,
    })
    .from(ajustesDeRentaAlCerrar)
    .innerJoin(cierresDeCiclo, eq(ajustesDeRentaAlCerrar.cierreId, cierresDeCiclo.id))
    .where(and(eq(ajustesDeRentaAlCerrar.contratoId, contratoId), eq(cierresDeCiclo.estado, 'vigente')));
  return filas.map((fila) => ({ ...fila, delCierre: true }));
}

/**
 * El artículo de la última renta del contrato, contando lo que devengaron los cierres. Todo es de la localidad del
 * contrato, así que la seguridad por localidad ve las mismas filas que quien cierra o devenga. Es una lectura aparte:
 * los ajustes no entran en las rentas vigentes que alimentan los topes al devengar.
 */
export async function ultimoArticuloDeRentaDelContrato(contratoId: string): Promise<string | null> {
  return ultimoArticuloEntregado([...(await devengos(contratoId)), ...(await ajustes(contratoId))]);
}
