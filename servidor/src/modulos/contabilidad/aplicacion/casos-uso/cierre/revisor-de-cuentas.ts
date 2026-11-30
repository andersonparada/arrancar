import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { cuadrarConElMayor, type SaldoDeAuxiliarEnlazado } from '../../../dominio/cierre/cuadratura.js';
import { fechasDeClave } from '../../../dominio/cierre/calendario-de-cierre.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { SaldosDeUnModulo } from '../../puertos/puertos-de-apertura.js';
import { hallazgosDeCuadratura } from './hallazgos-de-cuadratura.js';
import { hallazgoDeReversas, hallazgoDeSaldoPendiente, hallazgosDePendientes } from './hallazgos-del-mes.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';

type Especiales = Record<'puente' | 'porRegularizar' | 'ajustes' | 'ivaPorRectificar' | 'retenciones', string | null>;

const REGLAS_DE_SALDO = [
  {
    codigo: 'puente_de_apertura_con_saldo',
    clave: 'puente',
    motivo: 'La puente de apertura debe quedar en cero: lo que sobra es una diferencia de la carga inicial.',
  },
  {
    codigo: 'apertura_por_regularizar_con_saldo',
    clave: 'porRegularizar',
    motivo: 'Es lo que el contador debe regularizar contra su causa (error del año, de años anteriores o condonación).',
  },
  {
    codigo: 'retenciones_de_apertura_con_saldo',
    clave: 'retenciones',
    motivo:
      'Son retenciones de la apertura que no se sabe si se enteraron: el contador debe enterarlas o regularizarlas.',
  },
] as const;

const unicos = (ids: Array<string | null>): string[] => [...new Set(ids.filter((id): id is string => id !== null))];

/**
 * Lo que la revisión del cierre dice de las cuentas: las cuadraturas contra lo que informan los módulos, las puentes
 * y la transitoria de apertura, las reversas de ejercicios cerrados y lo que cada módulo dejó pendiente (§3.7).
 */
export class RevisorDeCuentas {
  constructor(private readonly dependencias: DependenciasDeCierre) {}

  async revisar(operador: Operador, clave: ClaveDePeriodo): Promise<HallazgoDeCierre[]> {
    const { consultas, modulos } = this.dependencias;
    const respuestas = await modulos.preguntar(operador, {
      fecha: fechasDeClave(clave).hasta,
      proposito: 'cuadratura',
    });
    const saldos = await this.enlazar(respuestas);
    const especiales = await this.cuentasEspeciales();
    const ids = unicos([...saldos.map(({ cuentaId }) => cuentaId), ...Object.values(especiales)]);
    const mayor = await consultas.mayorAlCierre(clave, ids);
    const etiquetas = await this.etiquetasDe(ids);
    return [
      ...(await this.deLaCuadratura({ clave, saldos, mayor, etiquetas })),
      ...this.deLasEspeciales({ especiales, mayor, etiquetas }),
      ...hallazgoDeReversas(
        await consultas.reversasEnCuentas(clave, unicos([especiales.ajustes, especiales.ivaPorRectificar])),
      ),
      ...hallazgosDePendientes(
        respuestas.map(({ saldos: s }) => ({ nombre: s.nombreDelModulo, pendientes: s.pendientes })),
      ),
    ];
  }

  /** El código y el nombre de cada cuenta, para que los mensajes digan de cuál hablan. */
  private async etiquetasDe(ids: readonly string[]): Promise<Map<string, string>> {
    const cuentas = await this.dependencias.cuentas.buscarVarias(ids);
    return new Map(cuentas.map((cuenta) => [cuenta.id.valor, `${cuenta.codigo} ${cuenta.instantanea().nombre}`]));
  }

  private async deLaCuadratura(datos: {
    clave: ClaveDePeriodo;
    saldos: SaldoDeAuxiliarEnlazado[];
    mayor: Map<string, number>;
    etiquetas: Map<string, string>;
  }): Promise<HallazgoDeCierre[]> {
    const { clave, saldos, mayor, etiquetas } = datos;
    const resultado = cuadrarConElMayor(saldos, mayor);
    const hayDiferencias = resultado.diferencias.length > 0;
    const explicaciones = {
      manualesEnCuentasDeControl: hayDiferencias
        ? await this.dependencias.consultas.manualesEnCuentasDeControl(clave)
        : 0,
      registrosTardios: hayDiferencias ? await this.dependencias.consultas.registrosTardios(clave) : 0,
    };
    return hallazgosDeCuadratura(resultado, { etiquetas, explicaciones });
  }

  private deLasEspeciales(datos: {
    especiales: Especiales;
    mayor: Map<string, number>;
    etiquetas: Map<string, string>;
  }): HallazgoDeCierre[] {
    const { especiales, mayor, etiquetas } = datos;
    return REGLAS_DE_SALDO.flatMap(({ codigo, clave, motivo }) => {
      const id = especiales[clave];
      return hallazgoDeSaldoPendiente({
        codigo,
        cuenta: id === null ? '' : (etiquetas.get(id) ?? id),
        saldoCentavos: id === null ? 0 : (mayor.get(id) ?? 0),
        motivo,
      });
    });
  }

  private async enlazar(respuestas: readonly SaldosDeUnModulo[]): Promise<SaldoDeAuxiliarEnlazado[]> {
    const cuentaPorRolYLlave = new Map<string, string | null>();
    const saldos: SaldoDeAuxiliarEnlazado[] = [];
    for (const { modulo, saldos: respuesta } of respuestas) {
      for (const linea of respuesta.lineas) {
        const clave = `${linea.rol}|${linea.llave ?? ''}`;
        if (!cuentaPorRolYLlave.has(clave))
          cuentaPorRolYLlave.set(clave, await this.dependencias.enlaces.cuentaDe(linea.rol, linea.llave));
        const { rol, llave, montoCentavos } = linea;
        saldos.push({
          modulo: respuesta.nombreDelModulo || modulo,
          rol,
          llave,
          montoCentavos,
          cuentaId: cuentaPorRolYLlave.get(clave) ?? null,
        });
      }
    }
    return saldos;
  }

  private async cuentasEspeciales(): Promise<Especiales> {
    const { enlaces } = this.dependencias;
    const de = (rol: RolDeCuenta) => enlaces.cuentaDe(rol, null);
    return {
      puente: await de('puente_de_apertura'),
      porRegularizar: await de('apertura_por_regularizar'),
      ajustes: await de('ajustes_de_ejercicios_anteriores'),
      ivaPorRectificar: await de('iva_por_rectificar'),
      retenciones: await de('retenciones_de_apertura'),
    };
  }
}
