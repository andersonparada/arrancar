import { and, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { movimientos as movimientosDeBancos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDeDevoluciones,
  DevolucionLeida,
  FiltroDeDevoluciones,
} from '../../aplicacion/puertos/puertos-de-devoluciones.js';
import { cobros } from './cobros.tablas.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';
import { nombreDe } from './directos-del-rango.consulta.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { devolucionDeFila, type FilaDeDevolucion } from './repositorio-de-devoluciones.drizzle.js';

const referencia = sql<string>`coalesce(${cobros.numeroImpreso},
  nullif(concat_ws('-', ${documentosDeCartera.serie}, ${documentosDeCartera.numero}), ''), 'sin número')`;

async function detalleDe(devolucionId: string): Promise<DevolucionLeida['detalle']> {
  const filas = await transaccionEnCurso()
    .select({
      cobroId: devolucionesDeSaldo.cobroId,
      abonoId: devolucionesDeSaldo.abonoId,
      monto: devolucionesDeSaldo.monto,
      referencia,
    })
    .from(devolucionesDeSaldo)
    .leftJoin(cobros, eq(cobros.id, devolucionesDeSaldo.cobroId))
    .leftJoin(documentosDeCartera, eq(documentosDeCartera.id, devolucionesDeSaldo.abonoId))
    .where(eq(devolucionesDeSaldo.devolucionId, devolucionId));
  return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
}

interface FilaConCliente {
  devolucion: FilaDeDevolucion;
  clienteNombre: string;
  referenciaDeBancos: string | null;
  hojaArchivadaPorNombre: string | null;
}

async function aLeida(fila: FilaConCliente): Promise<DevolucionLeida> {
  const { devolucion, clienteNombre, referenciaDeBancos, hojaArchivadaPorNombre } = fila;
  const detalle = await detalleDe(devolucion.id);
  return {
    ...devolucionDeFila(devolucion, detalle),
    referencia: devolucion.referencia ?? referenciaDeBancos,
    clienteNombre,
    detalle,
    hojaArchivadaPorNombre,
    motivoDeAnulacion: devolucion.motivoDeAnulacion,
  };
}

/** La lista y la ficha de las devoluciones (RLS por empresa). */
export class ConsultasDeDevolucionesDrizzle implements ConsultasDeDevoluciones {
  async listar(filtro: FiltroDeDevoluciones, { pagina, limite }: { pagina: number; limite: number }) {
    const donde = and(
      filtro.clienteId ? eq(devoluciones.clienteId, filtro.clienteId) : undefined,
      filtro.estado ? eq(devoluciones.estado, filtro.estado) : undefined,
    );
    const filas = await this.seleccionar(donde)
      .orderBy(desc(devoluciones.fecha), desc(devoluciones.creadoEn))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const [total] = await transaccionEnCurso().select({ total: count() }).from(devoluciones).where(donde);
    const leidas: DevolucionLeida[] = [];
    for (const fila of filas) leidas.push(await aLeida(fila));
    return { filas: leidas, total: total?.total ?? 0 };
  }

  async buscar(id: string): Promise<DevolucionLeida | null> {
    const [fila] = await this.seleccionar(eq(devoluciones.id, id));
    return fila ? aLeida(fila) : null;
  }

  private seleccionar(donde: SQL | undefined) {
    return transaccionEnCurso()
      .select({
        devolucion: devoluciones,
        clienteNombre: terceros.nombreMostrar,
        referenciaDeBancos: movimientosDeBancos.referencia,
        hojaArchivadaPorNombre: nombreDe(devoluciones.hojaArchivadaPor),
      })
      .from(devoluciones)
      .leftJoin(movimientosDeBancos, eq(movimientosDeBancos.id, devoluciones.movimientoId))
      .innerJoin(clientes, eq(clientes.id, devoluciones.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(donde);
  }
}
