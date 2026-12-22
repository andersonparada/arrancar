import type { Ciclo } from '../../../dominio/ciclo.js';
import type { DatosDeCosecha, RenglonDeCosechaDatos } from '../../../dominio/datos-de-cosecha.js';
import { aDiezmilesimas, deDiezmilesimas } from '../../../dominio/dosis.js';
import type { SolicitudDeCosecha, SolicitudDeProductoCosechado } from '../../dto/cosecha.dto.js';
import type { EntradaHecha } from '../../puertos/cosechas.js';
import type { CosechaCosteada } from './costear-cosecha.js';
import type { CosechaPreparada } from './preparar-cosecha.js';

/** Quetzales por unidad con seis decimales: centavos × 10⁸ ÷ diezmilésimas, redondeado (mitad hacia arriba). */
function costoUnitario(costoCentavos: number, cantidad: string): string {
  const divisor = aDiezmilesimas(cantidad);
  const micro = (BigInt(costoCentavos) * 200_000_000n + divisor) / (divisor * 2n);
  const texto = micro.toString().padStart(7, '0');
  return `${texto.slice(0, -6)}.${texto.slice(-6)}`;
}

interface Origen {
  solicitud: SolicitudDeCosecha;
  preparada: CosechaPreparada;
  costeada: CosechaCosteada;
  entrada: EntradaHecha;
}

/** Cómo se midió el producto: método, volumen, merma, humedad y boleta (lo escrito y lo que salió de la merma). */
function medicionDe(escrito: SolicitudDeProductoCosechado, bruta: bigint | null) {
  const { metodoDeMedicion, volumenM3, densidadTM3, mermaNormalPct, humedadPct, boletaDeBascula } = escrito;
  return {
    ...{ metodoDeMedicion, volumenM3, densidadTM3, mermaNormalPct, humedadPct, boletaDeBascula },
    cantidadBruta: bruta === null ? null : deDiezmilesimas(bruta),
  };
}

/** Los renglones con lo que Inventarios dejó (movimiento, lote y cantidad base) y lo que costó cada uno. */
function renglonesDe({ solicitud, preparada, costeada, entrada }: Origen): RenglonDeCosechaDatos[] {
  return entrada.renglones.map((entrado, indice) => {
    const producto = preparada.productos[indice]!;
    const costoCentavos = costeada.costosCentavos[indice]!;
    const { papel, precioDeReferencia, costosDeVentaEstimados, cuentaEnProduccion } = producto;
    return {
      ...{ papel, precioDeReferencia, costosDeVentaEstimados, cuentaEnProduccion, costoCentavos },
      ...{ articuloId: entrado.articuloId, loteId: entrado.loteId, movimientoId: entrado.movimientoId },
      cantidad: entrado.cantidadBase,
      calidad: solicitud.renglones[indice]!.calidad,
      costoUnitarioProvisional: costoUnitario(costoCentavos, entrado.cantidadBase),
      ...medicionDe(solicitud.renglones[indice]!, preparada.medidas[indice]!.bruta),
    };
  });
}

/** Los datos de la cosecha a partir de lo escrito, lo ya comprobado, lo costeado y lo que respondió Inventarios. */
export function datosDeCosecha(entrada: Origen & { ciclo: Ciclo; recibidaTrasCierre: boolean }): DatosDeCosecha {
  const { ciclo, solicitud, preparada, costeada, recibidaTrasCierre } = entrada;
  return {
    cicloId: ciclo.id.valor,
    parcelaId: solicitud.parcelaId,
    localidadId: ciclo.instantanea().localidadId,
    fecha: solicitud.fecha,
    bodegaId: solicitud.bodegaId,
    documentoDeInventarioId: entrada.entrada.documentoId,
    valuacion: costeada.valuacion,
    cuentaDeOtrosIngresosId: costeada.cuentaDeOtrosIngresosId,
    recibidaTrasCierre,
    avisoDeCarencia: preparada.avisoDeCarencia,
    observaciones: solicitud.observaciones,
    renglones: renglonesDe(entrada),
  };
}
