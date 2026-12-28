import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { esDeDiaComun } from '../dominio/dias-comunes-en-descanso.js';
import { sobraElRecargo } from '../dominio/recargos-en-dia-comun.js';
import type { DiaComunEnDescanso } from './dias-comunes-en-descanso.js';
import type {
  ConsultasDeDiasComunes,
  DescansosDeLasPersonas,
  DiaAnotado,
  PlanillaConDias,
} from './puertos/puertos-de-dias-comunes.js';

/** El recargo que sobra de una persona en una fecha; `anotado` son sus horas con recargo. */
export interface RecargoEnDiaComun extends Omit<DiaComunEnDescanso, 'parte'> {
  /** Centésimas de hora anotadas con recargo. */
  horas: number;
  /** Los días comunes que ya tiene anotados esa fecha. */
  comunes: DiaAnotado[];
}

const llave = ({ trabajadorId, fecha }: DiaAnotado) => `${trabajadorId}|${fecha}`;

export class RecargosEnDiaComun {
  constructor(
    private readonly consultas: Pick<ConsultasDeDiasComunes, 'anotados' | 'recargos'>,
    private readonly descansos: DescansosDeLasPersonas,
  ) {}

  /** Por fecha y por nombre. Lo aprobado no se recalcula: ya no hay qué resolver en ello. */
  async de(planilla: PlanillaConDias): Promise<RecargoEnDiaComun[]> {
    if (planilla.aprobada) return [];
    const recargos = await this.consultas.recargos(planilla);
    if (recargos.length === 0) return [];
    const comunes = (await this.consultas.anotados(planilla)).filter(({ clase }) => esDeDiaComun(clase));
    const lista: RecargoEnDiaComun[] = [];
    for (const fecha of [...new Set(recargos.map((r) => r.fecha))].sort()) {
      const delDia = recargos.filter((r) => r.fecha === fecha);
      lista.push(...(await this.delDia(delDia, comunes)));
    }
    return lista;
  }

  private async delDia(recargos: DiaAnotado[], comunes: DiaAnotado[]): Promise<RecargoEnDiaComun[]> {
    const fecha = recargos[0]!.fecha;
    const personas = [...new Set(recargos.map(({ trabajadorId }) => trabajadorId))];
    const detalles = await this.descansos.delDia(personas, fecha);
    return personas
      .flatMap((trabajadorId) => {
        const detalle = detalles.get(trabajadorId);
        if (!detalle) return [];
        const anotado = recargos.filter((r) => r.trabajadorId === trabajadorId);
        const suyos = comunes.filter((comun) => llave(comun) === llave(anotado[0]!));
        const horas = anotado.reduce((suma, { cantidad }) => suma + aCentavos(cantidad ?? '0'), 0);
        // Las unidades de la mañana también son día común, aunque lo que se anule o sume sean solo los días.
        const datos = { ...detalle, horas, conDiaComun: suyos.length > 0 };
        if (!sobraElRecargo(detalle.descanso, datos)) return [];
        const { nombre } = anotado[0]!;
        const dias = suyos.filter(({ clase }) => clase === 'dias');
        return [{ ...detalle, trabajadorId, nombre, fecha, anotado, horas, comunes: dias }];
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
}
