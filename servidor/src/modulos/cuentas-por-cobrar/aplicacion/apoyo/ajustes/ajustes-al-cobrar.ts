import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { exigirDiferenciaMenor, type AjusteNuevo } from '../../../dominio/ajuste-de-saldo.js';
import { fechaDeEfecto } from '../../../dominio/documento-por-cobrar.js';
import type { CargoParaCobrar } from '../../../dominio/cobros/lineas-del-cobro.js';
import { AjusteDeCargoNoCobrado } from '../../../dominio/errores-de-saldos.js';
import { AjusteRegistrado } from '../../../dominio/eventos-de-saldo.js';
import type { RepositorioDeAjustes, TopeDeAjustes } from '../../puertos/puertos-de-ajustes.js';
import type { PeticionDeCobro } from '../cobros/peticion-de-cobro.js';
import { ajustadoDe } from './dependencias-de-ajustes.js';
import { datosDelEvento } from './anular-el-ajuste.js';

export interface CobroConAjustes {
  /** La del cobro. */
  fecha: string;
  cargos: ReadonlyMap<string, CargoParaCobrar>;
  lineas: ReadonlyArray<{ cargoId: string; montoCentavos: number }>;
  retenciones: ReadonlyArray<{ cargoId: string; montoCentavos: number }>;
}

/** Una diferencia menor ya revisada, lista para guardarse con su cobro. */
export interface DiferenciaRevisada {
  cargoId: string;
  montoCentavos: number;
  /** Desde cuándo cuenta: la fecha del cobro o, si es posterior, el día en que entró el cargo. */
  fecha: string;
}

const sumaDelCargo = (lineas: CobroConAjustes['lineas'], cargoId: string): number =>
  lineas.filter((linea) => linea.cargoId === cargoId).reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);

/** La diferencia menor que se perdona al cobrar (§8.3 paso 5 de cartera): se revisa antes de numerar el recibo. */
export class AjustesAlCobrar {
  constructor(
    private readonly dependencias: {
      ajustes: RepositorioDeAjustes;
      tope: TopeDeAjustes;
      publicadorEventos: PublicadorEventos;
    },
  ) {}

  /** @throws AccesoDenegado, AjusteDeCargoNoCobrado y las reglas de `exigirDiferenciaMenor`. */
  async revisar(operador: Operador, pedido: PeticionDeCobro, cobro: CobroConAjustes): Promise<DiferenciaRevisada[]> {
    const pedidas = pedido.diferenciasMenores ?? [];
    if (pedidas.length === 0) return [];
    if (!pedido.puedeAjustar) throw new AccesoDenegado();
    const topeCentavos = await this.dependencias.tope.topeDeDiferenciaMenorCentavos(operador);
    const vistos = new Set<string>();
    const revisadas: DiferenciaRevisada[] = [];
    for (const [indice, { cargoId, monto }] of pedidas.entries()) {
      const cargo = cobro.cargos.get(cargoId);
      if (!cargo || vistos.has(cargoId)) throw new AjusteDeCargoNoCobrado(indice);
      vistos.add(cargoId);
      const montoCentavos = aCentavos(monto);
      exigirDiferenciaMenor({
        documento: cargo.documento,
        montoCentavos,
        saldoCentavos:
          cargo.saldoCentavos - sumaDelCargo(cobro.lineas, cargoId) - sumaDelCargo(cobro.retenciones, cargoId),
        ajustadoCentavos: await ajustadoDe(this.dependencias.ajustes, cargoId),
        topeCentavos,
        campo: `diferenciasMenores.${indice}.monto`,
      });
      revisadas.push({ cargoId, montoCentavos, fecha: fechaDeEfecto(cobro.fecha, cargo.documento) });
    }
    return revisadas;
  }

  /** Guarda los ajustes con su cobro y publica cada uno. */
  async guardar(
    operador: Operador,
    cobro: { id: string; clienteId: string; numeroImpreso: string | null },
    diferencias: readonly DiferenciaRevisada[],
  ): Promise<void> {
    const eventos: AjusteRegistrado[] = [];
    for (const { cargoId, montoCentavos, fecha } of diferencias) {
      const nuevo: AjusteNuevo = {
        id: crypto.randomUUID(),
        clienteId: cobro.clienteId,
        documentoId: cargoId,
        montoCentavos,
        fecha,
        motivo: `Diferencia menor al cobrar el recibo ${cobro.numeroImpreso ?? ''}`.trim(),
        cobroId: cobro.id,
      };
      const ajuste = await this.dependencias.ajustes.agregar(nuevo);
      eventos.push(new AjusteRegistrado(datosDelEvento(operador, ajuste)));
    }
    if (eventos.length > 0) await this.dependencias.publicadorEventos.publicar(eventos);
  }
}
