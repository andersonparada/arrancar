import { sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/cierre-de-ejercicio.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  avisoDelMes,
  pendienteDelAnio,
  type AlCerrarElAnio,
  type PorAclarar,
} from '../dominio/cierre-de-compras-pagadas.js';

export const CLAVE_DE_AL_CERRAR_EL_ANIO = 'libro-de-compras.compras_pagadas.al_cerrar_el_anio';

interface Rango {
  desde: string;
  hasta: string;
  fechaDeInicio: string;
}

/** Lo pagado antes del inicio de la contabilidad nunca cuenta: no pasó por la transitoria. */
async function porAclarar({ desde, hasta, fechaDeInicio }: Rango): Promise<PorAclarar> {
  const { rows } = await transaccionEnCurso().execute(sql`
    select count(*)::int as cantidad, coalesce(sum(monto), 0)::numeric(14,2)::text as monto
      from libro_de_compras.pagos_de_documentos
     where estado = 'vigente' and forma = 'por_aclarar' and fecha between greatest(${desde}::date, ${fechaDeInicio}::date)
       and ${hasta}::date`);
  const fila = rows[0] as unknown as { cantidad: number; monto: string };
  return { cantidad: fila.cantidad, montoCentavos: aCentavos(fila.monto) };
}

const alCerrar = ({ cuentaId, empresaId }: Operador) =>
  configuracion.lector.obtener<AlCerrarElAnio>(CLAVE_DE_AL_CERRAR_EL_ANIO, { cuentaId, empresaId });

/** Lo que Contabilidad pregunta al cerrar el mes y el año. */
export function responderAlCierre(unidadDeTrabajo: UnidadDeTrabajo): void {
  mediador.responder('libro-de-compras', 'contabilidad.revisar_cierre', (rango, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => avisoDelMes(await porAclarar(rango))),
  );
  mediador.responder('libro-de-compras', 'contabilidad.revisar_cierre_del_ejercicio', (rango, operador) =>
    unidadDeTrabajo.ejecutar(operador, async () => pendienteDelAnio(await porAclarar(rango), await alCerrar(operador))),
  );
}
