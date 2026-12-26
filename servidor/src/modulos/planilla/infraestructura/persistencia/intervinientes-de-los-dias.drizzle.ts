import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { CUADRILLA_FUERA_DE_ALCANCE } from '../../aplicacion/casos-uso/planillas/repartos-fuera-de-alcance.js';
import type { CambioDeLaFicha } from '../../aplicacion/dto/recibo.dto.js';
import { diasVisibles } from './dias-al-aprobar.drizzle.js';
import { sabadosDeLosDias } from './sabados-de-los-dias.sql.js';

type FilaDeDia = {
  dia_id: string;
  cuadrilla: string;
  fecha: string;
  usuario_id: string;
  en: string | Date;
  personas: number;
};

type FilaDePrecio = { precio_id: string; labor: string; fecha: string; usuario_id: string; en: string | Date };

const sinNombre = { trabajadorId: null, nombreDelUsuario: '' };

/** Quienes anotaron los días que la planilla paga; del día que no se ve no se dice la cuadrilla (se anota igual). */
async function quienesAnotaron(planillaId: string): Promise<CambioDeLaFicha[]> {
  const { rows } = await transaccionEnCurso().execute<FilaDeDia>(sql`
    select dia_id, cuadrilla, fecha::text, usuario_id, en, personas
      from planilla.intervinientes_de_los_dias(${planillaId}::uuid)`);
  const seVen = await diasVisibles(rows.map((f) => f.dia_id));
  const sabados = await sabadosDeLosDias([...seVen]);
  return rows.map(({ dia_id, cuadrilla, fecha, usuario_id, en, personas }) => {
    const nombre = seVen.has(dia_id) ? cuadrilla : CUADRILLA_FUERA_DE_ALCANCE;
    return {
      ...sinNombre,
      papel: 'dia_de_cuadrilla',
      nombreDelTrabajador: nombre,
      // Sin localidad: con la del día, quien no ve esa finca no podría anotar la intervención ni, así, calcular.
      localidadId: null,
      usuarioId: usuario_id,
      en: new Date(en).toISOString(),
      referenciaId: dia_id,
      dia: { cuadrilla: nombre, fecha, personas, ...sabados.get(dia_id) },
    };
  });
}

/** Quienes pusieron los precios con los que la planilla paga esos días. */
async function quienesPusieronPrecios(planillaId: string): Promise<CambioDeLaFicha[]> {
  const { rows } = await transaccionEnCurso().execute<FilaDePrecio>(sql`
    select precio_id, labor, fecha::text, usuario_id, en
      from planilla.precios_usados_en_la_planilla(${planillaId}::uuid)`);
  return rows.map(({ precio_id, labor, fecha, usuario_id, en }) => ({
    ...sinNombre,
    papel: 'precio_de_labor',
    nombreDelTrabajador: labor,
    localidadId: null,
    usuarioId: usuario_id,
    en: new Date(en).toISOString(),
    referenciaId: precio_id,
    precio: { labor, fecha },
  }));
}

export async function intervinientesDeLosDias(planillaId: string): Promise<CambioDeLaFicha[]> {
  return [...(await quienesAnotaron(planillaId)), ...(await quienesPusieronPrecios(planillaId))];
}
