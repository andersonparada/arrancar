import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambioDeControlDto } from '../../aplicacion/dto/cambio-de-control.dto.js';
import type { ConsultasDeCambiosDeControles } from '../../aplicacion/puertos/consultas-de-cambios-de-controles.js';

type Fila = Omit<CambioDeControlDto, 'cambiadoEn'> & { cambiadoEn: string | Date };

/** Lee de la auditoría el rastro de las variables de aprobación (recurso abierto: no lleva datos sensibles). */
export class ConsultasDeCambiosDeControlesEnAuditoria implements ConsultasDeCambiosDeControles {
  async ultimosDeAprobacion(empresaId: string): Promise<CambioDeControlDto[]> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select * from (
        select distinct on (au.registro_id)
               au.registro_id as "clave",
               au.anterior -> 'valorAnterior' as "valorAnterior",
               au.anterior -> 'valorQueQueda' as "valorVigente",
               au.motivo as "motivo",
               btrim(u.nombres || ' ' || u.apellidos) as "usuarioNombre",
               au.creado_en as "cambiadoEn"
          from core.auditoria au
          join core.usuarios u on u.id = au.usuario_id
         where au.empresa_id = ${empresaId}
           and au.recurso = 'bancos.configuracion' and au.accion = 'configurar'
           and starts_with(au.registro_id, 'bancos.aprobaciones.')
         order by au.registro_id, au.creado_en desc, au.id desc
      ) ultimos
      order by "cambiadoEn" desc`);
    return (rows as unknown as Fila[]).map((fila) => ({
      ...fila,
      cambiadoEn: new Date(fila.cambiadoEn).toISOString(),
    }));
  }
}
