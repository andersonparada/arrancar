import { and, desc, eq } from 'drizzle-orm';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  PactoGuardado,
  PactoPorGuardar,
  RepositorioDePactos,
} from '../../aplicacion/puertos/puertos-de-intereses.js';
import { condicionesDeCliente } from './condiciones-de-cliente.tablas.js';
import { pactosDeInteres as pactos } from './intereses.tablas.js';

type Fila = { pacto: typeof pactos.$inferSelect; clienteNombre: string };

const aPacto = ({ pacto, clienteNombre }: Fila): PactoGuardado & { archivoId: string } => ({
  id: pacto.id,
  clienteId: pacto.clienteId,
  clienteNombre,
  tasaAnual: Number(pacto.tasaAnual),
  diasDeGracia: pacto.diasDeGracia,
  desde: pacto.desde,
  hasta: pacto.hasta,
  usoDelCliente: pacto.usoDelCliente,
  justificacionDelUso: pacto.justificacionDelUso,
  motivoDeLaTasa: pacto.motivoDeLaTasa,
  promedioDeReferencia: Number(pacto.promedioDeReferencia),
  archivoId: pacto.archivoId,
});

const conSuCliente = () =>
  transaccionEnCurso()
    .select({ pacto: pactos, clienteNombre: terceros.nombreMostrar })
    .from(pactos)
    .innerJoin(clientes, eq(clientes.id, pactos.clienteId))
    .innerJoin(terceros, eq(terceros.id, clientes.terceroId));

export class RepositorioDePactosDeInteresDrizzle implements RepositorioDePactos {
  async listar(clienteId?: string) {
    const filas = await conSuCliente()
      .where(clienteId ? eq(pactos.clienteId, clienteId) : undefined)
      .orderBy(desc(pactos.desde), desc(pactos.creadoEn));
    return filas.map(aPacto);
  }

  async obtener(id: string) {
    const [fila] = await conSuCliente().where(eq(pactos.id, id));
    return fila ? aPacto(fila) : null;
  }

  async guardar({ referencia, tasaAnual, ...pacto }: PactoPorGuardar): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(pactos)
      .values({
        ...pacto,
        empresaId: deLaTransaccion.empresa(),
        tasaAnual: tasaAnual.toFixed(2),
        promedioDeReferencia: referencia.promedio.toFixed(2),
        fuenteDeReferencia: referencia.fuente,
        fechaDeReferencia: referencia.fecha,
      })
      .returning({ id: pactos.id });
    return fila!.id;
  }

  async cerrar(id: string, hasta: string): Promise<void> {
    await transaccionEnCurso().update(pactos).set({ hasta }).where(eq(pactos.id, id));
  }

  async cliente(clienteId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar, esTrabajador: condicionesDeCliente.esTrabajador })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .leftJoin(condicionesDeCliente, eq(condicionesDeCliente.clienteId, clientes.id))
      .where(eq(clientes.id, clienteId));
    return fila ? { nombre: fila.nombre, esTrabajador: fila.esTrabajador ?? false } : null;
  }

  async existeElArchivo(archivoId: string, recurso: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: archivos.id })
      .from(archivos)
      .where(and(eq(archivos.id, archivoId), eq(archivos.recursoDueno, recurso)));
    return filas.length > 0;
  }
}
