import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GenteDeLabor } from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { GenteDeLaLabor, LaborDelDiaGuardada, RenglonDeGente } from '../../puertos/labores-del-dia.js';
import type { DependenciasDelDia } from './dependencias.js';

const numero = (texto: string | null) => (texto === null ? null : Number(texto));

const firma = ({ trabajadorId, parte, horas, unidades }: GenteDeLaLabor) =>
  JSON.stringify([trabajadorId, numero(parte), numero(horas), numero(unidades)]);

/** Solo se dan de baja los renglones que cambian y se agregan los nuevos. */
export function comparar(antes: RenglonDeGente[], despues: GenteDeLaLabor[]) {
  const vigentes = new Set(antes.map(firma));
  const quedan = new Set(despues.map(firma));
  return {
    bajas: antes.filter((renglon) => !quedan.has(firma(renglon))).map(({ id }) => id),
    altas: despues.filter((persona) => !vigentes.has(firma(persona))),
  };
}

async function cambiarUna(
  { labores, consultas, auditoria }: DependenciasDelDia,
  { operador, labor, personas }: { operador: Operador; labor: LaborDelDiaGuardada; personas: GenteDeLaLabor[] },
): Promise<void> {
  const { bajas, altas } = comparar(await labores.genteVigente(labor.id), personas);
  if (bajas.length === 0 && altas.length === 0) return;
  const anterior = await consultas.obtener(labor.id);
  await labores.darDeBajaGente(bajas);
  await labores.agregarGente({ ...labor, empresaId: operador.empresaId }, altas);
  await labores.recalcular(labor.id);
  await auditoria.registrar({ recurso: 'cultivos.labores', registroId: labor.id, accion: 'corregir', anterior });
}

/** La labor se conserva, con su número, sus aplicaciones y su lugar. */
export async function cambiarGente(
  dependencias: DependenciasDelDia,
  operador: Operador,
  cambios: GenteDeLabor[],
): Promise<void> {
  if (cambios.length === 0) return;
  const vigentes = await dependencias.labores.vigentes(cambios.map(({ laborDelDiaId }) => laborDelDiaId));
  for (const { laborDelDiaId, personas } of cambios) {
    for (const labor of vigentes.filter((l) => l.laborDelDiaId === laborDelDiaId)) {
      await cambiarUna(dependencias, { operador, labor, personas });
    }
  }
}
