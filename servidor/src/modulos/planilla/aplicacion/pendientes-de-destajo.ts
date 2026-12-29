import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { faltaLoProducido, unidadesSinSeparar } from '../dominio/asueto-a-destajo.js';
import { esDeDiaComun } from '../dominio/dias-comunes-en-descanso.js';
import { DIA_ENTERO, MEDIO } from '../dominio/dias-de-cuadrilla/partes-del-dia.js';
import type {
  ConsultasDeDiasComunes,
  DescansosDeLasPersonas,
  DetalleDelDescanso,
  DiaAnotado,
  PlanillaConDias,
} from './puertos/puertos-de-dias-comunes.js';

/** Lo de una persona en una fecha que hay que preguntar antes de aprobar. */
export interface PendienteDeDestajo extends DetalleDelDescanso {
  trabajadorId: string;
  nombre: string;
  fecha: string;
  /** Las horas con recargo sin producción, o las unidades sin separar. */
  anotado: DiaAnotado[];
  /** Las horas con recargo ya anotadas ese día. */
  conRecargo: DiaAnotado[];
  /** Las unidades de ese día que no dicen de qué parte son. */
  sinParte: DiaAnotado[];
  /** La mañana de ese día ya está dicha: por otras unidades o por lo anotado como días. */
  mananaDicha: boolean;
  /** Los montos de salario extraordinario de la fecha que no dicen si son el recargo de la tarde. */
  montosSinResponder: DiaAnotado[];
}

export interface LoPendienteDeDestajo {
  horasSinProducir: PendienteDeDestajo[];
  unidadesSinSeparar: PendienteDeDestajo[];
}

const NADA: LoPendienteDeDestajo = { horasSinProducir: [], unidadesSinSeparar: [] };

interface LoDelDia {
  comunes: DiaAnotado[];
  recargos: DiaAnotado[];
  montos: DiaAnotado[];
}

type Grupo = LoDelDia & { trabajadorId: string; fecha: string };

const llaveDe = ({ trabajadorId, fecha }: DiaAnotado) => `${fecha}|${trabajadorId}`;

function agrupar(lo: LoDelDia): Grupo[] {
  const grupos = new Map<string, Grupo>();
  for (const clave of ['comunes', 'recargos', 'montos'] as const) {
    for (const dia of lo[clave]) {
      const { trabajadorId, fecha } = dia;
      const grupo = grupos.get(llaveDe(dia)) ?? { trabajadorId, fecha, comunes: [], recargos: [], montos: [] };
      grupo[clave].push(dia);
      grupos.set(llaveDe(dia), grupo);
    }
  }
  return [...grupos.values()];
}

/** Las horas sin lo producido de quien ese día trabajó a destajo. */
function horasDe({ recargos, comunes }: Grupo, detalle: DetalleDelDescanso): DiaAnotado[] {
  const aDestajo = detalle.aDestajo || comunes.some(({ clase }) => clase === 'unidades');
  if (detalle.descanso === 'no') return [];
  return recargos.filter((recargo) => faltaLoProducido(recargo, { aDestajo }));
}

/**
 * Las unidades de un medio asueto que no dicen de qué parte del día son. Con horas con recargo también se preguntan: las
 * unidades pueden incluir las de la tarde y se pagarían dos veces. Con un monto de salario extraordinario se pregunta si es
 * ese recargo: con «sí» queda respondido. Con un día común de más de medio día, lo pregunta antes «Pagar con recargo».
 */
function unidadesDe({ montos, comunes }: Grupo, { descanso }: DetalleDelDescanso): DiaAnotado[] {
  if (montos.some(({ esRecargoDeLaTarde }) => esRecargoDeLaTarde === true)) return [];
  const dias = comunes.filter(({ clase }) => clase === 'dias');
  const parte = dias.reduce((suma, { cantidad }) => suma + aCentavos(cantidad ?? '0') * (DIA_ENTERO / 100), 0);
  return parte > MEDIO ? [] : unidadesSinSeparar(comunes, descanso);
}

export class PendientesDeDestajo {
  constructor(
    private readonly consultas: Pick<ConsultasDeDiasComunes, 'anotados' | 'recargos' | 'recargosComoMonto'>,
    private readonly descansos: DescansosDeLasPersonas,
  ) {}

  /** Por fecha y por nombre; en una aprobada, lo que se pagó sin haberlo dicho. */
  async de(planilla: PlanillaConDias): Promise<LoPendienteDeDestajo> {
    const lo: LoDelDia = {
      comunes: (await this.consultas.anotados(planilla)).filter(({ clase }) => esDeDiaComun(clase)),
      recargos: await this.consultas.recargos(planilla),
      montos: await this.consultas.recargosComoMonto(planilla),
    };
    const grupos = agrupar(lo).filter((g) => g.recargos.length > 0 || g.comunes.some((c) => c.clase === 'unidades'));
    if (grupos.length === 0) return NADA;
    const lista: LoPendienteDeDestajo = { horasSinProducir: [], unidadesSinSeparar: [] };
    for (const fecha of [...new Set(grupos.map((g) => g.fecha))].sort()) {
      await this.delDia(
        grupos.filter((g) => g.fecha === fecha),
        lista,
      );
    }
    // En una aprobada se avisa lo que pudo pagarse de menos: con horas con recargo o un monto, la tarde sí se pagó.
    if (planilla.aprobada) lista.unidadesSinSeparar = lista.unidadesSinSeparar.filter(sinNadaPorLaTarde);
    return lista;
  }

  private async delDia(grupos: Grupo[], lista: LoPendienteDeDestajo): Promise<void> {
    const fecha = grupos[0]!.fecha;
    const personas = grupos.map(({ trabajadorId }) => trabajadorId);
    const detalles = await this.descansos.delDia(personas, fecha);
    for (const grupo of grupos.sort((a, b) => nombreDe(a).localeCompare(nombreDe(b), 'es'))) {
      const detalle = detalles.get(grupo.trabajadorId);
      if (!detalle) continue;
      const mananaDicha = mananaDichaEn(grupo.comunes);
      const montosSinResponder = grupo.montos.filter((m) => (m.esRecargoDeLaTarde ?? null) === null);
      const sinParte = grupo.comunes.filter((c) => c.clase === 'unidades' && c.parteDelDia === null);
      const dia = { trabajadorId: grupo.trabajadorId, fecha, nombre: nombreDe(grupo), conRecargo: grupo.recargos };
      const base = { ...detalle, ...dia, sinParte, mananaDicha, montosSinResponder };
      const horas = horasDe(grupo, detalle);
      const unidades = unidadesDe(grupo, detalle);
      if (horas.length > 0) lista.horasSinProducir.push({ ...base, anotado: horas });
      if (unidades.length > 0) lista.unidadesSinSeparar.push({ ...base, anotado: unidades });
    }
  }
}

const sinNadaPorLaTarde = ({ conRecargo, montosSinResponder }: PendienteDeDestajo): boolean =>
  conRecargo.length === 0 && montosSinResponder.length === 0;

/** El medio día a jornal es la mañana, igual que las unidades que ya dicen su parte. */
const mananaDichaEn = (comunes: readonly DiaAnotado[]): boolean =>
  comunes.some(({ clase, cantidad, parteDelDia }) =>
    clase === 'dias' ? Number(cantidad ?? 0) > 0 : Number(parteDelDia ?? 0) > 0,
  );

const nombreDe = ({ comunes, recargos }: Grupo): string => (recargos[0] ?? comunes[0])!.nombre;
