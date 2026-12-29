import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { validarDocumentoDeInteres } from '../../../dominio/intereses/documento-de-interes.js';
import {
  DocumentoDeInteresInvalido,
  ImporteDeInteresInvalido,
  InteresExcedeLoPendiente,
} from '../../../dominio/intereses/errores-de-intereses.js';
import {
  exigirEncendidos,
  RECURSO_DE_LIQUIDACIONES,
  type DependenciasDeIntereses,
} from '../../apoyo/intereses/dependencias-de-intereses.js';
import { interesDeLosCargos, type InteresDelCargo } from '../../apoyo/intereses/interes-de-los-cargos.js';
import type { LiquidacionPorGuardar } from '../../puertos/puertos-de-intereses.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface LineaDeInteres {
  cargoId: string;
  centavos: number;
}

interface Pedido {
  clienteId: string;
  hasta: string;
  lineas: readonly LineaDeInteres[];
}

/** El interés de cada cargo pedido a esa fecha, ya bloqueado: a lo sumo se cobra o perdona lo pendiente. */
async function pendientesDe(dependencias: DependenciasDeIntereses, { clienteId, hasta, lineas }: Pedido) {
  const cargos = lineas.map((l) => l.cargoId);
  await dependencias.intereses.bloquear(cargos);
  if ((await dependencias.notasEnTramite.cargosConInteresEnTramite(cargos)).length > 0) {
    throw new InteresExcedeLoPendiente(
      'El interés de esa venta ya se pidió en una nota de débito que espera al certificador.',
    );
  }
  const intereses = await interesDeLosCargos(dependencias, { clienteId, hasta });
  return lineas.map(({ cargoId, centavos }) => {
    const interes = intereses.find((i) => i.cargo.id === cargoId);
    if (centavos <= 0) throw new ImporteDeInteresInvalido('El importe debe ser mayor que cero.');
    if (!interes || centavos > interes.pendienteCentavos) {
      throw new InteresExcedeLoPendiente(
        `El interés pendiente al ${hasta} es Q${deCentavos(interes?.pendienteCentavos ?? 0)}: no se puede cobrar ni perdonar más.`,
      );
    }
    return { interes, centavos };
  });
}

function filaDe(
  { interes, centavos }: { interes: InteresDelCargo; centavos: number },
  { hasta, documentoId, motivo }: { hasta: string; documentoId: string | null; motivo: string | null },
): LiquidacionPorGuardar {
  const { cargo, calculo, pacto } = interes;
  return {
    ...{ clienteId: cargo.clienteId, cargoId: cargo.id, documentoDeInteresId: documentoId, motivo, hasta },
    tipo: documentoId ? 'documentado' : 'condonado',
    importeCentavos: centavos,
    desde: calculo.desde ?? hasta,
    capitalCentavos: calculo.capitalPendienteCentavos,
    dias: calculo.dias,
    tasaAnual: pacto.tasaAnual,
  };
}

export interface InteresPorDocumentar {
  clienteId: string;
  documentoId: string;
  lineas: LineaDeInteres[];
}

/**
 * Liga el interés de uno o varios cargos con el documento que ya se emitió y registró para cobrarlo (nota de débito,
 * factura o comprobante). Desde entonces ese documento es un cargo más, que no genera interés.
 */
export class DocumentarIntereses extends CasoDeUsoConFuncion<InteresPorDocumentar, void> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  /** @throws DocumentoDeInteresInvalido o InteresExcedeLoPendiente. */
  protected async correr(_operador: Operador, { clienteId, documentoId, lineas }: InteresPorDocumentar): Promise<void> {
    await exigirEncendidos(this.dependencias);
    await this.dependencias.intereses.bloquear([documentoId]);
    const documentos = await this.dependencias.intereses.documentosParaLigar(clienteId);
    const documento = documentos.find((d) => d.id === documentoId);
    if (!documento || lineas.some((l) => l.cargoId === documentoId)) {
      throw new DocumentoDeInteresInvalido('Ese documento no sirve para cobrar interés: elija uno de la lista.');
    }
    const hasta = documento.fechaEmision;
    const pedidas = await pendientesDe(this.dependencias, { clienteId, hasta, lineas });
    validarDocumentoDeInteres(
      documento,
      pedidas.map(({ interes: { cargo } }) => ({ id: cargo.id, emision: cargo.emision, deControl: cargo.deControl })),
      pedidas.map((p) => p.centavos),
    );
    const filas = pedidas.map((p) => filaDe(p, { hasta, documentoId, motivo: null }));
    await this.dependencias.intereses.registrar(filas);
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_LIQUIDACIONES, registroId: documentoId, accion: 'confirmar' },
      anterior: { documento: documento.documento, hasta, cargos: filas },
    });
  }
}

export interface Condonacion {
  clienteId: string;
  cargoId: string;
  centavos: number;
  motivo: string;
}

/**
 * Perdona todo o parte del interés que aún no tiene documento: no lleva partida ni papel fiscal. Lo ya documentado se
 * rebaja con una nota de crédito sobre su documento.
 */
export class CondonarInteres extends CasoDeUsoConFuncion<Condonacion, void> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { clienteId, cargoId, centavos, motivo }: Condonacion): Promise<void> {
    await exigirEncendidos(this.dependencias);
    const hasta = await this.dependencias.reloj.hoy(operador);
    const [pedida] = await pendientesDe(this.dependencias, { clienteId, hasta, lineas: [{ cargoId, centavos }] });
    if (!pedida) throw new RecursoNoEncontrado('El cargo');
    const fila = filaDe(pedida, { hasta, documentoId: null, motivo });
    await this.dependencias.intereses.registrar([fila]);
    await this.dependencias.auditoria.registrar({
      ...{ recurso: RECURSO_DE_LIQUIDACIONES, registroId: cargoId, accion: 'ajustar', motivo },
      anterior: {
        documento: pedida.interes.cargo.documento,
        pendiente: deCentavos(pedida.interes.pendienteCentavos),
        condonado: deCentavos(centavos),
      },
    });
  }
}
