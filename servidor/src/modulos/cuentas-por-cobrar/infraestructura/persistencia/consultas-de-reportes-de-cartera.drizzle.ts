import { eq } from 'drizzle-orm';
import { cuentasBancarias } from '../../../bancos/infraestructura/persistencia/cuentas-bancarias.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ConsultasDeReportesDeCartera,
  FiltroDeCobrosRealizados,
} from '../../aplicacion/puertos/puertos-de-reportes-de-cartera.js';
import type { CarteraAlCorte } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import type { HechoDelCliente } from '../../dominio/reportes-de-cartera/estado-de-cuenta.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';
import { anticiposDeServicio } from './anticipos-de-servicio.consulta.js';
import { documentosConSaldoAl, recibosConSaldoAl } from './cartera-al-corte.consulta.js';
import { castigosDelPeriodo } from './castigos-del-periodo.consulta.js';
import { cobrosDelPeriodo } from './cobros-del-periodo.consulta.js';
import { hechosDelClienteSql } from './hechos-del-cliente.sql.js';

interface FilaDeHecho extends Record<string, unknown> {
  llave: string;
  fecha: string;
  concepto: HechoDelCliente['concepto'] | 'cobro_rechazado';
  documento: string;
  clase: HechoDelCliente['clase'];
  monto: string;
  baja: string | null;
}

/** Cada fila es un hecho y, si se deshizo, además su reverso en la fecha de la baja. */
function hechosDeFila({ monto, baja, concepto, ...fila }: FilaDeHecho, hasta: string): HechoDelCliente[] {
  const rechazado = concepto === 'cobro_rechazado';
  const montoCentavos = aCentavos(monto);
  const hecho = { ...fila, concepto: rechazado ? ('cobro' as const) : concepto, montoCentavos, esAnulacion: false };
  if (baja === null || baja > hasta) return [hecho];
  const reverso = { ...hecho, fecha: baja, montoCentavos: -montoCentavos, esAnulacion: true };
  return [hecho, rechazado ? { ...reverso, concepto: 'rechazo' as const } : reverso];
}

export class ConsultasDeReportesDeCarteraDrizzle implements ConsultasDeReportesDeCartera {
  async carteraAl(corte: string, clienteId?: string): Promise<CarteraAlCorte> {
    return {
      documentos: await documentosConSaldoAl(corte, clienteId),
      recibos: await recibosConSaldoAl(corte, clienteId),
    };
  }

  async hechosDelCliente(clienteId: string, hasta: string): Promise<HechoDelCliente[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeHecho>(hechosDelClienteSql(clienteId, hasta));
    return rows.flatMap((fila) => hechosDeFila(fila, hasta));
  }

  cobrosDelPeriodo(filtro: FiltroDeCobrosRealizados) {
    return cobrosDelPeriodo(filtro);
  }

  castigosDelPeriodo(filtro: Rango & { clienteId?: string | undefined }) {
    return castigosDelPeriodo(filtro);
  }

  anticiposDeServicio() {
    return anticiposDeServicio();
  }

  async nombreDeCuenta(cuentaBancariaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: cuentasBancarias.nombre })
      .from(cuentasBancarias)
      .where(eq(cuentasBancarias.id, cuentaBancariaId));
    return fila?.nombre ?? null;
  }

  async cliente(clienteId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ clienteNombre: terceros.nombreMostrar, nit: terceros.nit })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(eq(clientes.id, clienteId));
    return fila ?? null;
  }
}
