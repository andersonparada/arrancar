import { comoPropietario } from './consultas-de-propietario.js';

/**
 * Lleva a otra fecha la anulación de un depósito, con su reversa, para simular que se anuló ese día. La reversa se anota
 * una sola vez: aquí el dueño de la base apaga el disparador mientras la cambia.
 */
export async function fecharLaAnulacion(
  depositoId: string,
  fecha: { dia: string } | { masDias: number },
): Promise<void> {
  const tabla = 'cuentas_por_cobrar.depositos_de_efectivo';
  const nueva = 'dia' in fecha ? '$2::date' : 'fecha_de_anulacion + $2::int';
  await comoPropietario(`alter table ${tabla} disable trigger anotar_fecha_de_reversa`, []);
  await comoPropietario(
    `update ${tabla} set fecha_de_anulacion = ${nueva}, fecha_de_reversa = ${nueva} where id = $1`,
    [depositoId, 'dia' in fecha ? fecha.dia : fecha.masDias],
  );
  await comoPropietario(`alter table ${tabla} enable trigger anotar_fecha_de_reversa`, []);
}
