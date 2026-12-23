import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambioDeLaFicha } from '../../aplicacion/dto/recibo.dto.js';

type Fila = {
  jornada_id: string;
  cuadrilla: string;
  fecha: string;
  usuario_id: string;
  en: string | Date;
  personas: number;
  altas: number;
};

const aCambio = ({ jornada_id, cuadrilla, fecha, usuario_id, en, personas, altas }: Fila): CambioDeLaFicha => ({
  papel: 'reparto_de_cuadrilla',
  trabajadorId: null,
  nombreDelTrabajador: cuadrilla,
  localidadId: null,
  usuarioId: usuario_id,
  nombreDelUsuario: '',
  en: new Date(en).toISOString(),
  referenciaId: jornada_id,
  reparto: { cuadrilla, fecha, personas, altas },
});

/**
 * Cada usuario que alguna vez repartió una jornada que la planilla paga (S1): aunque otro lo haya reemplazado, sigue
 * sin poder aprobar lo que repartió.
 */
export async function repartosDeCuadrillas(planillaId: string): Promise<CambioDeLaFicha[]> {
  const { rows } = await transaccionEnCurso().execute<Fila>(sql`
    select jornada_id, cuadrilla, fecha::text, usuario_id, en, personas, altas
      from planilla.repartos_de_la_planilla(${planillaId}::uuid)`);
  return rows.map(aCambio);
}
