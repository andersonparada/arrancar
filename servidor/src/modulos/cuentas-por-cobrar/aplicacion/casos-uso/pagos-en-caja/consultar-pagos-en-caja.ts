import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { claseSugerida } from '../../../dominio/cobros/clases-de-recibo.js';
import { medioDeCobroDe } from '../../../dominio/cobros/medios-de-caja.js';
import type { ReciboDeCobroDto } from '../../dto/cobro.dto.js';
import type { ClienteParaCobrarEnCajaDto, OpcionesDePagoEnCajaDto } from '../../dto/pago-en-caja.dto.js';
import type { DependenciasDeLeerPagosEnCaja } from '../../apoyo/pagos-en-caja/dependencias-de-pagos-en-caja.js';
import { recibosDe } from '../../apoyo/pagos-en-caja/recibos-del-pago.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** Cuántos clientes devuelve la búsqueda del mostrador (S-17). */
const MAXIMO_DE_CLIENTES = 10;

/** Los turnos abiertos a la vista del cajero y los medios con que puede recibir. */
export class ObtenerOpcionesDePagoEnCaja extends CasoDeUsoConFuncion<void, OpcionesDePagoEnCajaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerPagosEnCaja) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador): Promise<OpcionesDePagoEnCajaDto> {
    const { pagos } = this.dependencias;
    const turnos = await pagos.turnosAbiertos();
    const medios = (await pagos.medios()).flatMap((medio) => {
      const tipo = medio.activo ? medioDeCobroDe(medio) : null;
      return tipo ? [{ id: medio.id, nombre: medio.nombre, medio: tipo, pideReferencia: medio.pideReferencia }] : [];
    });
    return { turnos, medios, claseSugerida: claseSugerida(await this.dependencias.formas.clases()) };
  }
}

/** La búsqueda de clientes del mostrador: solo nombre e identificador parcial, sin dar `terceros.ver` (S-17). */
export class BuscarClientesParaCobrarEnCaja extends CasoDeUsoConFuncion<string, ClienteParaCobrarEnCajaDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerPagosEnCaja) {
    super(dependencias.guardia);
  }

  protected correr(_operador: Operador, texto: string): Promise<ClienteParaCobrarEnCajaDto[]> {
    return this.dependencias.pagos.buscarClientes(texto.trim(), MAXIMO_DE_CLIENTES);
  }
}

/** Los recibos de los pagos de un turno, para reimprimirlos. Solo de las cajas que el operador ve. */
export class ListarPagosDelTurno extends CasoDeUsoConFuncion<string, ReciboDeCobroDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerPagosEnCaja) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, turnoId: string): Promise<ReciboDeCobroDto[]> {
    const { pagos, lecturas } = this.dependencias;
    return recibosDe(lecturas, await pagos.delTurno(turnoId));
  }
}

/** Los recibos del mismo pago que ese cobro (uno o dos), para imprimirlos juntos. @throws RecursoNoEncontrado */
export class ObtenerRecibosDelPago extends CasoDeUsoConFuncion<string, ReciboDeCobroDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerPagosEnCaja) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, cobroId: string): Promise<ReciboDeCobroDto[]> {
    const { pagos, lecturas } = this.dependencias;
    const recibos = await pagos.delPagoDelCobro(cobroId);
    if (recibos.length === 0) throw new RecursoNoEncontrado('El recibo');
    return recibosDe(lecturas, recibos);
  }
}
