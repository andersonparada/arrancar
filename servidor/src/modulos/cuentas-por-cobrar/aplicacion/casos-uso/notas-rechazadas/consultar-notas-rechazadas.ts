import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { decisionesDe, esDeDebito, sePuedeEmitirOtra } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { NotaRechazadaDto } from '../../dto/nota-rechazada.dto.js';
import {
  PERMISOS_DE_LAS_NOTAS,
  type DependenciasDeNotasRechazadas,
} from '../../apoyo/notas-rechazadas/dependencias.js';
import { hechosDe } from '../../apoyo/notas-rechazadas/hechos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';
import { tienePermiso } from '../../tiene-permiso.js';

async function dtoDe(
  { lecturas }: DependenciasDeNotasRechazadas,
  nota: NotaRechazadaGuardada,
  puede: boolean,
): Promise<NotaRechazadaDto> {
  const enElLibro = await lecturas.enElLibro(nota.documentoDeLibroId);
  const rechazada = (await lecturas.certificacion(nota.certificacionId))!;
  const nueva = nota.nuevaCertificacionId ? await lecturas.certificacion(nota.nuevaCertificacionId) : null;
  const hechos = hechosDe(nota);
  return {
    ...{ id: nota.id, origen: nota.origen, debito: esDeDebito(nota.tipoDte), decision: nota.decision },
    documento: `${rechazada.serie}-${rechazada.numero}`,
    total: deCentavos(enElLibro.totalCentavos),
    faltaConfirmarElMes: !hechos.reemplazada && !esDeDebito(nota.tipoDte) && !hechos.sinRebajar,
    decisiones: puede ? decisionesDe(hechos) : [],
    puedeEmitirOtra: puede && sePuedeEmitirOtra(hechos),
    enTramite: hechos.enTramite,
    errorDeLaNueva: nota.errorDeLaNueva,
    reemplazadaPor: nueva ? `${nueva.serie}-${nueva.numero}` : null,
    avisos: nota.avisos,
  };
}

/** Las notas de una venta que la SAT rechazó y lo que quien mira puede hacer con cada una. */
export class ConsultarNotasRechazadas extends CasoDeUsoConFuncion<string, NotaRechazadaDto[], AsignacionesDelUsuario> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeNotasRechazadas) {
    super(dependencias.guardia);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /** @throws RecursoNoEncontrado si la venta no existe, no se ve o Factura electrónica está apagada. */
  protected async correr(
    operador: Operador,
    ventaId: string,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<NotaRechazadaDto[]> {
    const { modulos, ventas, rechazadas } = this.dependencias;
    if (!(await modulos.estanActivos(operador)) || !(await ventas.leerVenta(ventaId))) {
      throw new RecursoNoEncontrado('La venta');
    }
    const lista: NotaRechazadaDto[] = [];
    for (const nota of await rechazadas.deLaVenta(ventaId)) {
      const puede = tienePermiso(asignaciones, PERMISOS_DE_LAS_NOTAS[nota.origen]);
      lista.push(await dtoDe(this.dependencias, nota, puede));
    }
    return lista;
  }
}
