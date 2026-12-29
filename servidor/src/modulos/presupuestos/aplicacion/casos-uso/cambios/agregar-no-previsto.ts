import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { lineasDeCambio } from '../../../dominio/cambios.js';
import { exigirCupoDeRenglones, type Presupuesto } from '../../../dominio/presupuesto.js';
import { Renglon } from '../../../dominio/renglon.js';
import type { PresupuestoConRenglonesDto, RenglonDto, SolicitudDeNoPrevisto } from '../../dto/presupuesto.dto.js';
import { presupuestoExistente } from '../presupuestos/dependencias-de-presupuestos.js';
import { exigirRubroActivo, renglonLeido } from '../renglones/dependencias-de-renglones.js';
import {
  auditarCambio,
  exigirQueSeCambie,
  huellaDe,
  vigenteDe,
  yaAnotado,
  type DependenciasDeCambios,
  type Idempotencia,
} from './comun-de-cambios.js';

interface Solicitud {
  presupuestoId: string;
  solicitud: SolicitudDeNoPrevisto;
}

function idempotenciaDe({ presupuestoId, solicitud }: Solicitud): Idempotencia | null {
  const { rubroId, mes, descripcion, mesesParaPagar, monto, renglonOrigenId, motivo } = solicitud;
  const clave = solicitud.claveDeIdempotencia;
  const contenido = [presupuestoId, 'no_previsto', rubroId, mes, descripcion, mesesParaPagar, aCentavos(monto)];
  return clave ? { clave, huella: huellaDe([...contenido, renglonOrigenId ?? null, motivo]) } : null;
}

export class AgregarNoPrevisto {
  constructor(private readonly dependencias: DependenciasDeCambios) {}

  /**
   * Lo que no estaba previsto en un aprobado: un renglón con original en cero y su monto como ampliación o, si sale de
   * otro renglón, como traslado. Todo o nada; repetido con la misma clave no se agrega otra vez.
   * @throws CambioDePresupuestoRechazado, PresupuestoInvalido, RecursoNoEncontrado o ClaveDeCambioReutilizada.
   */
  ejecutar(operador: Operador, pedido: Solicitud): Promise<PresupuestoConRenglonesDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoExistente(repositorio, pedido.presupuestoId);
      if (!(await yaAnotado(this.dependencias, idempotenciaDe(pedido)))) {
        const { motivo } = pedido.solicitud;
        await exigirQueSeCambie(this.dependencias, operador, { presupuesto, motivo });
        const nuevo = await this.agregarEnCero(operador, presupuesto, pedido);
        await this.darleDinero(pedido, nuevo);
      }
      return consultas.obtener(pedido.presupuestoId);
    });
  }

  private async agregarEnCero(operador: Operador, presupuesto: Presupuesto, { presupuestoId, solicitud }: Solicitud) {
    const { renglones, rubros } = this.dependencias;
    const { rubroId, mes, descripcion, mesesParaPagar } = solicitud;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const enCero = { rubroId, mes, descripcion, mesesParaPagar, cantidad: null, costoUnitario: null, monto: '0' };
    const renglon = Renglon.crear({ empresaId, presupuestoId }, enCero);
    presupuesto.exigirMes(mes);
    await exigirRubroActivo(rubros, rubroId);
    exigirCupoDeRenglones(await renglones.contar(presupuestoId));
    await renglones.agregar([renglon]);
    return renglonLeido(this.dependencias, presupuestoId, renglon.id.valor);
  }

  private async darleDinero(pedido: Solicitud, nuevo: RenglonDto): Promise<void> {
    const { presupuestoId, solicitud } = pedido;
    const { monto, motivo, renglonOrigenId } = solicitud;
    const origen = renglonOrigenId ? await renglonLeido(this.dependencias, presupuestoId, renglonOrigenId) : null;
    const comun = { monto, trasladoId: randomUUID() };
    const lineas = origen
      ? lineasDeCambio({ ...comun, clase: 'traslado', renglon: vigenteDe(origen), destino: vigenteDe(nuevo) })
      : lineasDeCambio({ ...comun, clase: 'ampliacion', renglon: vigenteDe(nuevo) });
    await this.dependencias.renglones.agregarCambios(lineas, { motivo, idempotencia: idempotenciaDe(pedido) });
    const renglones = origen ? [origen, nuevo] : [nuevo];
    await auditarCambio(this.dependencias, { presupuestoId, renglones, motivo });
  }
}
