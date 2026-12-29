import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PropositoDeSaldos } from '../../core/contratos/contabilidad.contratos.js';
import type {
  ConsultasDeApertura,
  LineaDeAperturaDelContador,
  ModulosApagados,
  PartidaDelContador,
  RegistradaTarde,
  AnuladaSinPartida,
  TardiaAnulada,
  SaldosDeLosModulos,
  SaldosDeUnModulo,
} from '../aplicacion/puertos/puertos-de-apertura.js';
import { SE_VUELVEN_A_ASENTAR } from '../dominio/hechos/altas-que-se-anulan.js';
import { EVENTOS_DE_CLASIFICACION } from '../dominio/hechos/movimientos-de-la-linea.js';
import type { HechosEnMemoria } from './dobles-de-hechos.js';
import type { Partida } from '../dominio/partida.js';
import type { CuentasEnMemoria } from './dobles-de-cuentas.js';
import type { PartidasEnMemoria } from './dobles-de-partidas.js';

/** Lo que los módulos «responden» en la prueba; guarda cada pregunta para comprobar a qué fecha se hizo. */
export class SaldosDeModulosFijos implements SaldosDeLosModulos {
  respuestas: SaldosDeUnModulo[] = [];
  readonly preguntas: Array<{ fecha: string; proposito: PropositoDeSaldos }> = [];

  async preguntar(
    _operador: Operador,
    datos: { fecha: string; proposito: PropositoDeSaldos },
  ): Promise<SaldosDeUnModulo[]> {
    this.preguntas.push(datos);
    return this.respuestas;
  }
}

/** Las lecturas de la apertura sobre las partidas que hay en memoria. */
export class AperturasEnMemoria implements ConsultasDeApertura {
  efectivoContado = 0;

  constructor(
    private readonly partidas: PartidasEnMemoria,
    private readonly cuentas: CuentasEnMemoria,
    private readonly hechos: HechosEnMemoria,
  ) {}

  private delContador(): Partida[] {
    return this.partidas.todas().filter((partida) => {
      const { tipo, origenModulo, estado } = partida.instantanea();
      return tipo === 'apertura' && origenModulo === null && estado !== 'anulada';
    });
  }

  async partidaDelContador(cuentaDeLaPuenteId: string | null): Promise<PartidaDelContador> {
    const partidas = this.delContador();
    const lineas = partidas.flatMap((partida) => partida.lineas);
    const enLaPuente = lineas.filter(({ cuentaId }) => cuentaId === cuentaDeLaPuenteId);
    return {
      existe: partidas.length > 0,
      saldoEnLaPuenteCentavos: enLaPuente.reduce((suma, { debe, haber }) => suma + debe - haber, 0),
    };
  }

  resultados = { hayVentasOGastos: false, hayResultadoDelEjercicio: false };

  async resultadosDeLaApertura() {
    return this.resultados;
  }

  async efectivoContadoAlIniciar(): Promise<number> {
    return this.efectivoContado;
  }

  async lineasDelContador(): Promise<LineaDeAperturaDelContador[]> {
    const lineas = this.delContador().flatMap((partida) => partida.lineas);
    return Promise.all(
      lineas.map(async (linea) => {
        const cuenta = await this.cuentas.obtener(linea.cuentaId);
        return {
          cuentaCodigo: cuenta.codigo,
          cuentaNombre: cuenta.nombre,
          debe: deCentavos(linea.debe),
          haber: deCentavos(linea.haber),
          terceroNit: linea.terceroId ? `NIT-${linea.terceroId}` : null,
          descripcion: linea.descripcion,
        };
      }),
    );
  }

  /** Las que la prueba dice que se anularon sin dejar partida. */
  readonly anuladas: AnuladaSinPartida[] = [];

  /** Las que la prueba dice que se registraron tarde y se anularon al cancelar la apertura. */
  readonly tardiasCanceladas: TardiaAnulada[] = [];

  async tardiasAnuladas(): Promise<TardiaAnulada[]> {
    return this.tardiasCanceladas;
  }

  async aperturasDeModulos(): Promise<Partida[]> {
    return this.partidas.todas().filter((partida) => {
      const { tipo, origenModulo, estado } = partida.instantanea();
      return tipo === 'apertura' && origenModulo !== null && estado === 'contabilizada';
    });
  }

  async modulosConLaAperturaCancelada(claves: readonly string[]): Promise<string[]> {
    const deModulos = this.partidas.todas().filter((partida) => partida.instantanea().tipo === 'apertura');
    return claves.filter((clave) => {
      const suyas = deModulos.filter((partida) => partida.instantanea().origenModulo === clave);
      return suyas.length > 0 && suyas.every((partida) => partida.instantanea().estado === 'anulada');
    });
  }

  async deLoRecogido(): Promise<Partida[]> {
    const vigentes = this.partidas.todas().filter((partida) => partida.instantanea().estado === 'contabilizada');
    const marcadas = vigentes.map((partida) => partida.instantanea()).filter(({ deLoRecogido }) => deLoRecogido);
    const susHechos = new Set(marcadas.map(({ hechoEventoId }) => hechoEventoId));
    const suyas = vigentes.filter((partida) => susHechos.has(partida.instantanea().hechoEventoId));
    const esReversa = (partida: Partida) => Number(partida.instantanea().reversaDeId !== null);
    return suyas.sort((una, otra) => esReversa(otra) - esReversa(una));
  }

  async clasificacionesDeCompras(): Promise<Partida[]> {
    return this.partidas.todas().filter((partida) => {
      const { hechoEventoId, estado } = partida.instantanea();
      const nombre = this.hechos.de(hechoEventoId ?? '')?.nombre;
      return estado === 'contabilizada' && (EVENTOS_DE_CLASIFICACION as readonly string[]).includes(nombre ?? '');
    });
  }

  async anuladasSinPartida(): Promise<AnuladaSinPartida[]> {
    return this.anuladas;
  }

  async reversasDe(originales: readonly Partida[]): Promise<Partida[]> {
    const ids = new Set(originales.map((partida) => partida.id.valor));
    return this.partidas.todas().filter((partida) => {
      const { reversaDeId, estado } = partida.instantanea();
      return estado === 'contabilizada' && reversaDeId !== null && ids.has(reversaDeId.valor);
    });
  }

  async registradasTarde(fechaDeInicio: string): Promise<RegistradaTarde[]> {
    const contabilizadas = this.contabilizadasConSuHecho();
    const esAnterior = ({ hecho }: RegistradaTarde) => hecho.fechaDelHecho < fechaDeInicio;
    const tardias = contabilizadas.filter(
      (registrada) => esAnterior(registrada) && esTardia(registrada.partida, fechaDeInicio),
    );
    const ids = new Set(tardias.map(({ partida }) => partida.id.valor));
    const reversas = contabilizadas.filter((registrada) => {
      const { reversaDeId } = registrada.partida.instantanea();
      const sobra = esAnterior(registrada) || SOBRAN_AUNQUE_SEAN_POSTERIORES.includes(registrada.hecho.nombre);
      return reversaDeId !== null && ids.has(reversaDeId.valor) && sobra;
    });
    return [...reversas, ...tardias];
  }

  private contabilizadasConSuHecho(): RegistradaTarde[] {
    return this.partidas.todas().flatMap((partida) => {
      const { estado, hechoEventoId } = partida.instantanea();
      const hecho = hechoEventoId ? this.hechos.de(hechoEventoId) : undefined;
      if (estado !== 'contabilizada' || hecho?.estado !== 'contabilizado') return [];
      const moduloQueInforma = partida.instantanea().origenModulo?.split('.')[0] ?? '';
      return [{ partida, hecho: { ...hecho, estado: 'anterior_al_inicio' as const }, moduloQueInforma }];
    });
  }
}

const SOBRAN_AUNQUE_SEAN_POSTERIORES = ['activos-fijos.activo_devuelto_a_construccion', ...SE_VUELVEN_A_ASENTAR];

function esTardia(partida: Partida, fechaDeInicio: string): boolean {
  const { tipo, reversaDeId, fechaDelHecho } = partida.instantanea();
  return tipo === 'automatica' && reversaDeId === null && fechaDelHecho === fechaDeInicio;
}

/** Los módulos que la prueba dice que están apagados (clave → nombre). */
export class ModulosApagadosFijos implements ModulosApagados {
  readonly apagados = new Map<string, string>();

  async de(): Promise<ReadonlyMap<string, string>> {
    return this.apagados;
  }
}
