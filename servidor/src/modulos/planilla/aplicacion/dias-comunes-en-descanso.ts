import { esDeDiaComun, hayQuePagarConRecargo, parteComun } from '../dominio/dias-comunes-en-descanso.js';
import type {
  ConsultasDeDiasComunes,
  DescansosDeLasPersonas,
  DetalleDelDescanso,
  DiaAnotado,
  PlanillaConDias,
} from './puertos/puertos-de-dias-comunes.js';

/** Lo común que una persona tiene anotado en un asueto o descanso suyo. */
export interface DiaComunEnDescanso extends DetalleDelDescanso {
  trabajadorId: string;
  nombre: string;
  fecha: string;
  /** Diezmilésimas de día trabajado. */
  parte: number;
  anotado: DiaAnotado[];
}

/** El módulo desde donde se corrige lo que no se escribió a mano; nulo si se resuelve desde la planilla. */
export function seCorrigeEn({ anotado }: Pick<DiaComunEnDescanso, 'anotado'>): 'jornada' | 'dia' | null {
  if (anotado.some(({ origen }) => origen === 'cuadrilla')) return 'jornada';
  return anotado.some(({ origen }) => origen === 'dia_de_cuadrilla') ? 'dia' : null;
}

const porPersona = (anotados: readonly DiaAnotado[]) => {
  const grupos = new Map<string, DiaAnotado[]>();
  for (const dia of anotados) grupos.set(dia.trabajadorId, [...(grupos.get(dia.trabajadorId) ?? []), dia]);
  return grupos;
};

export class DiasComunesEnDescanso {
  constructor(
    private readonly consultas: ConsultasDeDiasComunes,
    private readonly descansos: DescansosDeLasPersonas,
  ) {}

  /** Lo que falta resolver, por fecha y por nombre. «Descansó otro día» vale mientras ese otro día siga sin trabajo. */
  async de(planilla: PlanillaConDias): Promise<DiaComunEnDescanso[]> {
    const comunes = (await this.consultas.anotados(planilla)).filter(({ clase }) => esDeDiaComun(clase));
    const porResolver = await this.sinDescansoMovido(comunes);
    const fechas = [...new Set(porResolver.map(({ fecha }) => fecha))].sort();
    const lista: DiaComunEnDescanso[] = [];
    for (const fecha of fechas)
      lista.push(
        ...(await this.delDia(
          fecha,
          porResolver.filter((d) => d.fecha === fecha),
        )),
      );
    return lista;
  }

  private async sinDescansoMovido(anotados: DiaAnotado[]): Promise<DiaAnotado[]> {
    const quedan: DiaAnotado[] = [];
    for (const dia of anotados) {
      const movido = dia.descansoMovidoA;
      if (movido === null || (await this.consultas.trabajoEn(dia.trabajadorId, movido))) quedan.push(dia);
    }
    return quedan;
  }

  private async delDia(fecha: string, anotados: DiaAnotado[]): Promise<DiaComunEnDescanso[]> {
    const grupos = porPersona(anotados);
    const detalles = await this.descansos.delDia([...grupos.keys()], fecha);
    return [...grupos]
      .flatMap(([trabajadorId, anotado]) => {
        const detalle = detalles.get(trabajadorId);
        if (!detalle) return [];
        const parte = parteComun(anotado, detalle.descanso);
        if (!hayQuePagarConRecargo(detalle.descanso, parte)) return [];
        return [{ ...detalle, trabajadorId, nombre: anotado[0]!.nombre, fecha, parte, anotado }];
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
}
