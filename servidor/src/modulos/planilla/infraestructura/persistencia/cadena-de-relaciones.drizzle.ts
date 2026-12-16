import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CondicionDeSalario } from '../../aplicacion/puertos/puertos-de-finiquito.js';

/** Una relación de la persona, con su fin, su antigüedad y si ya tiene un finiquito vigente. */
export type RelacionDeLaCadena = {
  id: string;
  trabajadorId: string;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  antiguedadDesde: string;
  conFiniquito: boolean;
  condiciones: CondicionDeSalario[];
};

type Fila = Record<string, string | boolean | null>;

const lista = (valores: readonly string[]) =>
  sql`array[${sql.join(
    valores.map((valor) => sql`${valor}::uuid`),
    sql`, `,
  )}]::uuid[]`;

function condicionDe(fila: Fila): CondicionDeSalario | null {
  if (fila['vigente_desde'] === null) return null;
  const salario = fila['salario_base'];
  return {
    vigenteDesde: String(fila['vigente_desde']),
    tipoDePago: fila['tipo_de_pago'] as CondicionDeSalario['tipoDePago'],
    unidadDelSalario: fila['unidad_del_salario'] as CondicionDeSalario['unidadDelSalario'],
    salarioBase: salario === null ? null : aCentavos(String(salario)),
  };
}

const relacionDe = (fila: Fila): RelacionDeLaCadena => ({
  id: String(fila['relacion_id']),
  trabajadorId: String(fila['trabajador_id']),
  fechaDeInicio: String(fila['fecha_de_inicio']),
  fechaDeFin: fila['fecha_de_fin'] === null ? null : String(fila['fecha_de_fin']),
  antiguedadDesde: String(fila['antiguedad_desde']),
  conFiniquito: fila['con_finiquito'] === true,
  condiciones: [],
});

/**
 * Todas las relaciones de las personas con sus condiciones de salario, sin limitar por alcance de localidad o grupo
 * (función `security definer`, §26): el historial de la persona no depende de quién calcula.
 */
export async function relacionesDeLasPersonas(trabajadorIds: string[]): Promise<RelacionDeLaCadena[]> {
  if (trabajadorIds.length === 0) return [];
  const respuesta = await transaccionEnCurso().execute<Fila>(
    sql`select * from planilla.cadena_para_finiquito(${lista(trabajadorIds)})`,
  );
  const porId = new Map<string, RelacionDeLaCadena>();
  for (const fila of respuesta.rows) {
    const relacion = porId.get(String(fila['relacion_id'])) ?? relacionDe(fila);
    const condicion = condicionDe(fila);
    if (condicion !== null) relacion.condiciones.push(condicion);
    porId.set(relacion.id, relacion);
  }
  return [...porId.values()];
}
