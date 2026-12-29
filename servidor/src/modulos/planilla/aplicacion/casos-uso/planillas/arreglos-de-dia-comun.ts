import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { CLASE_EN_DESCANSO } from '../../../dominio/datos-de-novedad.js';
import { DiaComunNoSeResuelveAsi } from '../../../dominio/dias-comunes-en-descanso.js';
import {
  horasConRecargo,
  loProducido,
  mananaComun,
  pagadoQueLlevaRecargo,
} from '../../../dominio/dias-comunes-en-descanso.js';
import { inicioDeLaSemana } from '../../../dominio/calculo/calendario-de-calculo.js';
import { TrabajoEnDescansoYaAnotado } from '../../../dominio/errores-de-novedad.js';
import type { Novedad, Reemplazo } from '../../../dominio/novedad.js';
import { seCorrigeEn, type DiaComunEnDescanso } from '../../dias-comunes-en-descanso.js';
import type { SolicitudDeNovedad } from '../../dto/novedad.dto.js';
import { PreparadorDeNovedades } from '../../preparador-de-novedades.js';
import type { ConsultasDeDiasComunes } from '../../puertos/puertos-de-dias-comunes.js';
import {
  novedadExistente,
  RECURSO_DE_NOVEDADES,
  type DependenciasDeNovedades,
} from '../novedades/dependencias-de-novedades.js';
import { intervencionDe } from '../novedades/registrar-novedades.js';
import { comoRehacerElDiaEntero } from './mensajes-de-dia-comun.js';

/** Quién resuelve, contra qué planilla y por qué. */
export interface ContextoDelArreglo {
  operador: Operador;
  planillaId: string;
  motivo: string;
}

/** Lo que el recargo copia de lo anotado como común. */
export interface LoCopiado {
  precio: string | null;
  producido: { cantidad: string; unidad: string } | null;
  /** Lo que un recargo reemplaza; sin él, ninguno. */
  reemplaza?: Reemplazo;
  /** En unas unidades de la mañana de un medio asueto, la parte del día que dicen. */
  parteDelDia?: string;
}

const SIN_COPIA: LoCopiado = { precio: null, producido: null };

/** Lo que se le hace al día común de una persona: cada cambio deja su rastro en la auditoría. */
export class ArreglosDeDiaComun {
  private readonly preparador: PreparadorDeNovedades;

  constructor(
    private readonly dependencias: DependenciasDeNovedades,
    private readonly diasComunes: ConsultasDeDiasComunes,
  ) {
    this.preparador = new PreparadorDeNovedades(dependencias.consultas, dependencias.cifras, dependencias.descansos);
  }

  /**
   * Anula el día común y anota el trabajo en descanso o asueto con las horas de su jornada (o las escritas). En un medio
   * asueto la mañana queda como día común. La hora es la de lo pagado por ese día (sin la mañana común) entre las horas de
   * la parte anotada, no las escritas: así paga lo pagado × 1.5 (el motor toma la mayor entre ella, la del jornal y la mínima).
   */
  async pagarConRecargo(dia: DiaComunEnDescanso, horas: string | null, contexto: ContextoDelArreglo): Promise<void> {
    await this.exigirSinRecargoAnterior(dia);
    const centesimas = horas === null ? horasConRecargo(dia.descanso, dia.parte, dia.jornada) : aCentavos(horas);
    const precio = precioDeLoPagado(dia);
    const producido = loProducido(dia.anotado);
    const manana = mananaComun(dia.anotado, dia.descanso);
    const anuladas = dia.anotado.map(({ novedadId }) => novedadId);
    await this.noTrabajo(dia, contexto);
    const { trabajadorId, fecha } = dia;
    let mananaId: string | null = null;
    if (manana) {
      const solicitud = {
        trabajadorId,
        fecha,
        clase: 'dias',
        conceptoId: manana.conceptoId,
        cantidad: '0.50',
      } as const;
      mananaId = await this.anotar(solicitud, SIN_COPIA, contexto);
    }
    const conceptoId = await this.diasComunes.conceptoDeDescanso();
    const cantidad = deCentavos(centesimas);
    const solicitud: SolicitudDeNovedad = { trabajadorId, fecha, clase: CLASE_EN_DESCANSO, conceptoId, cantidad };
    await this.anotar(solicitud, { precio, producido, reemplaza: { anuladas, mananaId } }, contexto);
  }

  /**
   * Un día entero que ya tiene horas en asueto y además un día común es un medio asueto recargado que pasó a día
   * entero: no se recarga dos veces; se dice cómo rehacerlo.
   * @throws TrabajoEnDescansoYaAnotado
   */
  private async exigirSinRecargoAnterior(dia: DiaComunEnDescanso) {
    if (dia.descanso === 'mas_de_medio_dia') return;
    if (!(await this.dependencias.descansos.yaAnotado(dia.trabajadorId, dia.fecha)).enNovedades) return;
    throw new TrabajoEnDescansoYaAnotado(comoRehacerElDiaEntero(dia, seCorrigeEn(dia)));
  }

  /** Quita el día común: el asueto o el séptimo se pagan según sus reglas. */
  noTrabajo(dia: DiaComunEnDescanso, contexto: ContextoDelArreglo): Promise<void> {
    return this.anular(dia, dia.anotado, contexto);
  }

  /** Anula esas novedades de la persona, si se escribieron a mano. @throws DiaComunNoSeResuelveAsi */
  async anular(
    dia: Pick<DiaComunEnDescanso, 'anotado' | 'nombre'>,
    novedades: DiaComunEnDescanso['anotado'],
    contexto: ContextoDelArreglo,
  ): Promise<void> {
    exigirEscritoAMano(dia);
    await this.cambiar(novedades, 'anular', { contexto, cambio: (novedad) => novedad.anular() });
  }

  /**
   * El día anotado en su descanso es común porque descansó otro de la misma semana, ya pasado y sin nada trabajado. Nunca
   * para un asueto, que no se cambia de fecha.
   * @throws DiaComunNoSeResuelveAsi
   */
  async descansoOtroDia(dia: DiaComunEnDescanso, otroDia: string, contexto: ContextoDelArreglo): Promise<void> {
    await this.exigirOtroDescanso(dia, otroDia, contexto);
    await this.cambiar(dia.anotado, 'corregir', { contexto, cambio: (novedad) => novedad.descansoEn(otroDia) });
  }

  private async exigirOtroDescanso(dia: DiaComunEnDescanso, otroDia: string, { operador }: ContextoDelArreglo) {
    if (dia.esAsueto) throw new DiaComunNoSeResuelveAsi('Un asueto no se cambia por otro día de descanso.');
    const semana = (fecha: string) => inicioDeLaSemana(fecha, dia.fechaAncla);
    const hoy = await this.dependencias.reloj.hoy(operador);
    if (otroDia === dia.fecha || semana(otroDia) !== semana(dia.fecha) || otroDia > hoy) {
      throw new DiaComunNoSeResuelveAsi('Elija otro día ya pasado de esa misma semana de trabajo.');
    }
    if (await this.diasComunes.trabajoEn(dia.trabajadorId, otroDia)) {
      throw new DiaComunNoSeResuelveAsi(`${dia.nombre} tiene trabajo anotado ese otro día: no descansó.`);
    }
  }

  private async cambiar(
    anotado: DiaComunEnDescanso['anotado'],
    accion: 'anular' | 'corregir',
    { contexto, cambio }: { contexto: ContextoDelArreglo; cambio: (novedad: Novedad) => void },
  ): Promise<void> {
    const { novedades, consultas, auditoria } = this.dependencias;
    for (const { novedadId } of anotado) {
      const anterior = await consultas.obtener(novedadId);
      const novedad = await novedadExistente(novedades, novedadId);
      cambio(novedad);
      await novedades.guardar(novedad);
      const entrada = { recurso: RECURSO_DE_NOVEDADES, registroId: novedadId, accion, anterior };
      await auditoria.registrar({ ...entrada, motivo: contexto.motivo });
    }
  }

  /**
   * Cambia lo que dicen esas novedades, con su rastro en la auditoría. Cambia lo que se paga: quien lo hace queda como
   * interviniente de la planilla y no puede aprobarla si la empresa pide otra persona.
   */
  async corregir(
    anotado: DiaComunEnDescanso['anotado'],
    contexto: ContextoDelArreglo,
    cambio: (novedad: Novedad) => void,
  ): Promise<void> {
    const corregidas: Novedad[] = [];
    await this.cambiar(anotado, 'corregir', {
      contexto,
      cambio: (novedad) => {
        cambio(novedad);
        corregidas.push(novedad);
      },
    });
    await this.dependencias.intervinientes.anotar(corregidas.map((novedad) => intervencionDe(novedad, contexto)));
  }

  /** Con las mismas reglas que al escribirla en «Novedades»; quien la anota queda como interviniente de la planilla. */
  async anotar(solicitud: SolicitudDeNovedad, copiado: LoCopiado, contexto: ContextoDelArreglo): Promise<string> {
    const { precio, producido, reemplaza, parteDelDia } = copiado;
    const { operador, planillaId, motivo } = contexto;
    const { novedades, intervinientes, auditoria, consultas, reloj } = this.dependencias;
    const novedad = await this.preparador.preparar(solicitud, {
      empresaId: operador.empresaId,
      planilla: null,
      vista: { verMontos: true },
      acumulado: new Map(),
      hoy: () => reloj.hoy(operador),
    });
    if (precio !== null) novedad.conPrecioDeLoPagado(precio);
    if (producido) novedad.deLoProducido(producido);
    if (reemplaza) novedad.enLugarDe(reemplaza);
    if (parteDelDia) novedad.deLaManana(parteDelDia);
    await novedades.agregarVarias([novedad]);
    await intervinientes.anotar([intervencionDe(novedad, { planillaId, operador })]);
    const registroId = novedad.id.valor;
    const anterior = await consultas.obtener(registroId);
    await auditoria.registrar({ recurso: RECURSO_DE_NOVEDADES, registroId, accion: 'crear', anterior, motivo });
    return registroId;
  }
}

/** @throws DiaComunNoSeResuelveAsi si lo anotado se corrige desde una jornada o desde El día. */
export function exigirEscritoAMano(dia: Pick<DiaComunEnDescanso, 'anotado' | 'nombre'>): void {
  const donde = seCorrigeEn(dia);
  if (donde === null) return;
  const modulo = donde === 'jornada' ? 'la jornada de cuadrilla' : 'El día de la cuadrilla';
  throw new DiaComunNoSeResuelveAsi(`El día de ${dia.nombre} se anotó desde ${modulo}: corríjalo allí.`);
}

/**
 * La hora de lo pagado por el día, con cuatro decimales; nula si no queda nada por encima de la mañana común.
 * @throws DiaComunNoSeResuelveAsi si algo de lo anotado todavía no está en un recibo.
 */
function precioDeLoPagado({ anotado, descanso, parte, jornada, nombre }: DiaComunEnDescanso): string | null {
  if (anotado.some(({ pagado }) => aCentavos(pagado) <= 0)) {
    throw new DiaComunNoSeResuelveAsi(`Calcule la planilla que paga ese día antes de resolver el de ${nombre}.`);
  }
  const conRecargo = pagadoQueLlevaRecargo(anotado, descanso);
  return conRecargo > 0 ? (conRecargo / horasConRecargo(descanso, parte, jornada)).toFixed(4) : null;
}
