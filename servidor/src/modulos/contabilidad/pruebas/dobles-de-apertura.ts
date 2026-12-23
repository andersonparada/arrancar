import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PropositoDeSaldos } from '../../core/contratos/contabilidad.contratos.js';
import type {
  ConsultasDeApertura,
  LineaDeAperturaDelContador,
  PartidaDelContador,
  RegistradaTarde,
  SaldosDeLosModulos,
  SaldosDeUnModulo,
} from '../aplicacion/puertos/puertos-de-apertura.js';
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

  async aperturasDeModulos(): Promise<Partida[]> {
    return this.partidas.todas().filter((partida) => {
      const { tipo, origenModulo, estado } = partida.instantanea();
      return tipo === 'apertura' && origenModulo !== null && estado === 'contabilizada';
    });
  }

  async registradasTarde(fechaDeInicio: string): Promise<RegistradaTarde[]> {
    const anteriores = this.partidas.todas().flatMap((partida) => {
      const { estado, hechoEventoId } = partida.instantanea();
      const hecho = hechoEventoId ? this.hechos.de(hechoEventoId) : undefined;
      if (estado !== 'contabilizada' || hecho?.estado !== 'contabilizado') return [];
      if (hecho.fechaDelHecho >= fechaDeInicio) return [];
      return [{ partida, hecho: { ...hecho, estado: 'anterior_al_inicio' as const } }];
    });
    const tardias = new Set(
      anteriores.filter(({ partida }) => esTardia(partida, fechaDeInicio)).map(({ partida }) => partida.id.valor),
    );
    const reversaDeTardia = ({ partida }: RegistradaTarde) => {
      const { reversaDeId } = partida.instantanea();
      return reversaDeId !== null && tardias.has(reversaDeId.valor);
    };
    return [
      ...anteriores.filter(reversaDeTardia),
      ...anteriores.filter(({ partida }) => tardias.has(partida.id.valor)),
    ];
  }
}

function esTardia(partida: Partida, fechaDeInicio: string): boolean {
  const { tipo, reversaDeId, fechaDelHecho } = partida.instantanea();
  return tipo === 'automatica' && reversaDeId === null && fechaDelHecho === fechaDeInicio;
}
