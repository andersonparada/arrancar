import { and, desc, eq, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { nombreCompleto } from '../../../core/identidad/infraestructura/persistencia/consultas-usuarios.drizzle.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { FiltroDeTurnos, TurnoDto } from '../../aplicacion/dto/turno.dto.js';
import type { ConsultasDeTurnos } from '../../aplicacion/puertos/puertos-de-turnos.js';
import type { FotoDeCierre } from '../../dominio/foto-de-cierre.js';
import { cajas } from './cajas.tablas.js';
import { turnos } from './turnos.tablas.js';

const LIMITE_DE_TURNOS = 200;

const columnas = {
  id: turnos.id,
  cajaId: turnos.cajaId,
  cajaNombre: cajas.nombre,
  numero: turnos.numero,
  anioDeNumero: turnos.anioDeNumero,
  responsableId: turnos.responsableId,
  responsable: nombreCompleto,
  abiertoEn: turnos.abiertoEn,
  cerradoEn: turnos.cerradoEn,
  fechaDeOperacion: turnos.fechaDeOperacion,
  fondoInicial: turnos.fondoInicial,
  estado: turnos.estado,
};

type Fila = Awaited<ReturnType<ConsultasDeTurnosDrizzle['filas']>>[number];

const aDto = ({ abiertoEn, cerradoEn, ...resto }: Fila): TurnoDto => ({
  ...resto,
  abiertoEn: abiertoEn.toISOString(),
  cerradoEn: cerradoEn?.toISOString() ?? null,
});

/** La seguridad por alcance de las cajas limita los turnos que se ven. Los fondos viajan como texto. */
export class ConsultasDeTurnosDrizzle implements ConsultasDeTurnos {
  async listar({ cajaId, estado }: FiltroDeTurnos): Promise<TurnoDto[]> {
    const condiciones: SQL[] = [];
    if (cajaId) condiciones.push(eq(turnos.cajaId, cajaId));
    if (estado) condiciones.push(eq(turnos.estado, estado));
    return (await this.filas(and(...condiciones), LIMITE_DE_TURNOS)).map(aDto);
  }

  async obtener(turnoId: string): Promise<TurnoDto> {
    const [fila] = await this.filas(eq(turnos.id, turnoId), 1);
    if (!fila) throw new RecursoNoEncontrado('El turno');
    return aDto(fila);
  }

  async fotoDeCierre(turnoId: string): Promise<FotoDeCierre | null> {
    const [fila] = await transaccionEnCurso()
      .select({ foto: turnos.fotoDeCierre })
      .from(turnos)
      .where(eq(turnos.id, turnoId));
    if (!fila) throw new RecursoNoEncontrado('El turno');
    return (fila.foto as FotoDeCierre | null) ?? null;
  }

  filas(condicion: SQL | undefined, limite: number) {
    return transaccionEnCurso()
      .select(columnas)
      .from(turnos)
      .innerJoin(cajas, eq(cajas.id, turnos.cajaId))
      .innerJoin(usuarios, eq(usuarios.id, turnos.responsableId))
      .where(condicion)
      .orderBy(desc(turnos.abiertoEn))
      .limit(limite);
  }
}
