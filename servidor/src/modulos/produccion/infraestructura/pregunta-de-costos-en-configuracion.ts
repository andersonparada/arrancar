import { sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { PreguntaDeCostos } from '../aplicacion/puertos/pregunta-de-costos.js';

const CLAVE = 'produccion.costos.incluir_mano_de_obra';
const MOTIVO = 'Respuesta inicial de la empresa';

export class PreguntaDeCostosEnConfiguracion implements PreguntaDeCostos {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async llevaContabilidad({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('contabilidad');
  }

  async contestada({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return (await configuracion.lector.origenDe(CLAVE, { cuentaId, empresaId })) === 'empresa';
  }

  async bloquear({ empresaId }: Operador): Promise<void> {
    const llave = `produccion.pregunta_de_costos:${empresaId}`;
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(hashtextextended(${llave}, 0))`);
  }

  async guardar({ cuentaId, empresaId, usuarioId }: Operador, incluir: boolean): Promise<void> {
    await configuracion.establecer.ejecutar({
      destino: { cuentaId, empresaId },
      modulosActivos: await this.modulosActivos.activosPara(cuentaId),
      ...{ clave: CLAVE, nivel: 'empresa', valor: incluir, usuarioId, motivo: MOTIVO },
    });
  }
}
