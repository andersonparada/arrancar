import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esArqueoCiego } from '../../../dominio/reglas-de-arqueos.js';
import type { Turno } from '../../../dominio/turno.js';
import type { ResumenDelTurnoDto } from '../../dto/arqueo.dto.js';
import {
  esperadoActual,
  puedeVerLoEsperado,
  type DependenciasDeArqueos,
} from '../../apoyo/arqueos/dependencias-de-arqueos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Base = Pick<ResumenDelTurnoDto, 'turnoId' | 'estado' | 'fondoInicial'>;

const SIN_TOTALES = { efectivoEsperado: null, chequesEsperados: null, partidas: null, cierre: null };

export class ObtenerResumenDelTurno extends CasoDeUsoConFuncion<string, ResumenDelTurnoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeArqueos) {
    super(dependencias.guardia);
  }

  /**
   * Los totales del turno: en vivo si está abierto y la foto guardada si ya cerró. Si el arqueo es ciego, quien no tiene
   * `arqueos.ver-esperado` solo recibe el fondo: lo esperado se oculta en la API, no solo en la pantalla (S-18).
   * @throws RecursoNoEncontrado si el turno no existe o el operador no ve su caja.
   */
  protected async correr(operador: Operador, turnoId: string): Promise<ResumenDelTurnoDto> {
    const turno = await this.dependencias.turnos.bloquear(turnoId, 'compartir');
    if (!turno) throw new RecursoNoEncontrado('El turno');
    const propias = turno.instantanea();
    const base: Base = { turnoId, estado: propias.estado, fondoInicial: deCentavos(propias.fondoInicialEnCentavos) };
    if (await this.esCiegoPara(operador, propias.cajaId)) return { ...base, oculto: true, ...SIN_TOTALES };
    if (propias.estado === 'cerrado') {
      const cierre = await this.dependencias.consultasDeTurnos.fotoDeCierre(turnoId);
      return { ...base, oculto: false, ...SIN_TOTALES, cierre };
    }
    return this.enVivo(base, turno);
  }

  private async esCiegoPara(operador: Operador, cajaId: string): Promise<boolean> {
    const { controles, accesos } = this.dependencias;
    const modo = await controles.arqueoCiego(operador.cuentaId, operador.empresaId);
    const usuarios = await accesos.usuariosConAcceso(cajaId);
    return esArqueoCiego(modo, usuarios.length) && !(await puedeVerLoEsperado(this.dependencias, operador));
  }

  private async enVivo(base: Base, turno: Turno): Promise<ResumenDelTurnoDto> {
    const { esperado, partidas } = await esperadoActual(this.dependencias, turno);
    return {
      ...base,
      oculto: false,
      efectivoEsperado: deCentavos(esperado.efectivoEnCentavos),
      chequesEsperados: deCentavos(esperado.chequesEnCentavos),
      partidas: partidas.map(({ origen, medioId, clase, montoEnCentavos }) => ({
        origen,
        medioId,
        clase,
        monto: deCentavos(montoEnCentavos),
      })),
      cierre: null,
    };
  }
}
