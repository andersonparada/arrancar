import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';

/** Los nombres con que se conoce al cliente: el que se muestra, la razón social, el comercial y el de la persona. */
export async function nombresDelCliente(clienteId: string): Promise<string[]> {
  const [fila] = await transaccionEnCurso()
    .select({
      mostrar: terceros.nombreMostrar,
      razon: terceros.razonSocial,
      comercial: terceros.nombreComercial,
      nombres: terceros.nombres,
      apellidos: terceros.apellidos,
    })
    .from(clientes)
    .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
    .where(eq(clientes.id, clienteId));
  if (!fila) return [];
  const persona = [fila.nombres, fila.apellidos].filter(Boolean).join(' ');
  return [fila.mostrar, fila.razon, fila.comercial, persona].filter((nombre): nombre is string => Boolean(nombre));
}
