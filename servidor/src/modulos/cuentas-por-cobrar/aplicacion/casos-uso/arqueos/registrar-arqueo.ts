import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Arqueo } from '../../../dominio/arqueo.js';
import { ArqueoDeCierreRepetido } from '../../../dominio/errores-de-arqueos.js';
import { esArqueoCiego } from '../../../dominio/reglas-de-arqueos.js';
import type { Turno } from '../../../dominio/turno.js';
import type { ArqueoDto, SolicitudDeArqueo } from '../../dto/arqueo.dto.js';
import {
  esperadoActual,
  puedeVerLoEsperado,
  type DependenciasDeArqueos,
} from '../../apoyo/arqueos/dependencias-de-arqueos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/** Lo que contó la persona, con el dinero ya en centavos enteros. */
function loContado({ conteo, cheques, otrosMedios }: SolicitudDeArqueo) {
  return {
    conteo: conteo.map(({ denominacion, cantidad }) => ({ denominacionCentavos: aCentavos(denominacion), cantidad })),
    cheques: cheques.map(({ numero, banco, monto }) => ({ numero, banco, montoCentavos: aCentavos(monto) })),
    otrosMedios: otrosMedios.map(({ medioId, monto }) => ({ medioId, montoCentavos: aCentavos(monto) })),
  };
}

export class RegistrarArqueo extends CasoDeUsoConFuncion<SolicitudDeArqueo, ArqueoDto> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeArqueos) {
    super(dependencias.guardia);
  }

  /**
   * Registra el conteo de la caja en un turno abierto, parcial o de cierre. El servidor recalcula lo contado, lo esperado
   * y las diferencias; con el arqueo ciego, quien no tiene `arqueos.ver-esperado` no recibe lo esperado ni las diferencias.
   * @throws RecursoNoEncontrado si el turno no existe o el operador no ve su caja. @throws TurnoNoAbierto.
   * @throws ArqueoDeCierreRepetido si ya hay uno de cierre vigente.
   * @throws ConteoInvalido, ChequesInvalidos, OtrosMediosInvalidos si lo contado no cumple su forma.
   * @throws MotivoDeDiferenciaObligatorio si el efectivo se aparta más que la tolerancia o los cheques no cuadran.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeArqueo): Promise<ArqueoDto> {
    const { arqueos, consultas } = this.dependencias;
    const turno = await this.turnoParaArquear(solicitud);
    const arqueo = await this.armar(operador, { turno, solicitud });
    await arqueos.agregar(arqueo);
    const verEsperado = await puedeVerLoEsperado(this.dependencias, operador);
    return consultas.obtener(arqueo.id.valor, { verEsperado });
  }

  private async turnoParaArquear(solicitud: SolicitudDeArqueo): Promise<Turno> {
    const turno = await this.dependencias.turnos.bloquear(solicitud.turnoId, 'compartir');
    if (!turno) throw new RecursoNoEncontrado('El turno');
    turno.exigirAbierto();
    if (solicitud.clase === 'de_cierre' && (await this.dependencias.arqueos.deCierreVigente(solicitud.turnoId))) {
      throw new ArqueoDeCierreRepetido();
    }
    return turno;
  }

  private async armar(operador: Operador, datos: { turno: Turno; solicitud: SolicitudDeArqueo }): Promise<Arqueo> {
    const { turno, solicitud } = datos;
    const { controles, accesos } = this.dependencias;
    const propias = turno.instantanea();
    const { esperado } = await esperadoActual(this.dependencias, turno);
    const modo = await controles.arqueoCiego(operador.cuentaId, operador.empresaId);
    const usuarios = await accesos.usuariosConAcceso(propias.cajaId);
    return Arqueo.registrar({
      empresaId: propias.empresaId,
      turnoId: propias.id.valor,
      cajaId: propias.cajaId,
      clase: solicitud.clase,
      arqueadoPor: operador.usuarioId,
      ...loContado(solicitud),
      motivoDeDiferencia: solicitud.motivoDeDiferencia,
      esperado,
      toleranciaEnCentavos: await controles.toleranciaEnCentavos(operador.cuentaId, operador.empresaId),
      eraCiego: esArqueoCiego(modo, usuarios.length),
    });
  }
}
