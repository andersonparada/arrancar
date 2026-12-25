import { and, between, desc, eq, inArray, sum } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { sql } from 'drizzle-orm';
import type {
  ConsultasDeDeclaraciones,
  MesDeRetencionDelIsr,
} from '../../aplicacion/puertos/puertos-de-declaraciones.js';
import type {
  DeclaracionDeIgss,
  EstadoDeDeclaracion,
  ResumenDelMes,
} from '../../dominio/declaraciones/datos-de-declaracion.js';
import { declaracionesDeIgss } from './declaraciones-de-igss.tablas.js';
import { declaracionDeIgss } from './declaraciones.mapeadores.js';
import { veLaEmpresaEntera } from './reportes.sql.js';

interface FilaDelResumen extends Record<string, unknown> {
  trabajadores: number;
  base: string;
  laboral: string;
  patronal: string;
  irtra: string;
  intecap: string;
  altas: number;
  bajas: number;
  afiliados_sin_numero: number;
  planillas_sin_aprobar: number;
}

/**
 * Lee de la empresa entera, sin limitar por alcance, lo que la declaración y el ISR suman (funciones `security
 * definer` de la migración 0028: solo totales y conteos), y la lista de declaraciones.
 */
export class ConsultasDeDeclaracionesDrizzle implements ConsultasDeDeclaraciones {
  veLaEmpresaEntera = veLaEmpresaEntera;

  async resumenDelMes(mes: string): Promise<ResumenDelMes> {
    const respuesta = await transaccionEnCurso().execute<FilaDelResumen>(
      sql`select * from planilla.resumen_para_declarar(${mes}::date)`,
    );
    const fila = respuesta.rows[0]!;
    return {
      trabajadores: Number(fila.trabajadores),
      baseCentavos: aCentavos(fila.base),
      laboralCentavos: aCentavos(fila.laboral),
      patronalCentavos: aCentavos(fila.patronal),
      irtraCentavos: aCentavos(fila.irtra),
      intecapCentavos: aCentavos(fila.intecap),
      altas: Number(fila.altas),
      bajas: Number(fila.bajas),
      afiliadosSinNumero: Number(fila.afiliados_sin_numero),
      planillasSinAprobar: Number(fila.planillas_sin_aprobar),
    };
  }

  async ajusteDeProduccionEntre(desde: string, hasta: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sum(declaracionesDeIgss.ajusteDeProduccion) })
      .from(declaracionesDeIgss)
      .where(
        and(
          inArray(declaracionesDeIgss.estado, ['presentada', 'pagada']),
          between(declaracionesDeIgss.mes, `${desde.slice(0, 7)}-01`, hasta),
        ),
      );
    return aCentavos(fila?.total ?? '0');
  }

  async isrRetenidoDelMes(mes: string, por: MesDeRetencionDelIsr): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: string }>(
      sql`select planilla.isr_retenido_del_mes(${mes}::date, ${por}::text) as total`,
    );
    return aCentavos(String(respuesta.rows[0]?.total ?? '0'));
  }

  async recibosConIsrSinPagar(mes: string): Promise<number> {
    const respuesta = await transaccionEnCurso().execute<{ total: number }>(
      sql`select planilla.recibos_con_isr_sin_pagar(${mes}::date) as total`,
    );
    return Number(respuesta.rows[0]?.total ?? 0);
  }

  async listar(filtro: { estado?: EstadoDeDeclaracion }): Promise<DeclaracionDeIgss[]> {
    const consulta = transaccionEnCurso().select().from(declaracionesDeIgss);
    const filtrada = filtro.estado ? consulta.where(eq(declaracionesDeIgss.estado, filtro.estado)) : consulta;
    const filas = await filtrada.orderBy(desc(declaracionesDeIgss.mes), desc(declaracionesDeIgss.creadoEn)).limit(200);
    return filas.map(declaracionDeIgss);
  }
}
