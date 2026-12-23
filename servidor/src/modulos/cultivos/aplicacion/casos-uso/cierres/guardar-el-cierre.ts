import type { Ciclo } from '../../../dominio/ciclo.js';
import type { DesgloseDelCierre } from '../../../dominio/desglose-del-cierre.js';
import type { AjusteEnInventarios } from './ajustar-en-inventarios.js';
import type { MetodoDelCierre } from '../../dto/cierre.dto.js';
import type { AjusteDeRentaNuevo, PrecioDeReferenciaDelCierre } from '../../puertos/cierres.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';
import { precioComoTexto } from './precios-del-cierre.js';
import type { CierrePreparado } from './preparar-cierre.js';

type Entrada = {
  ciclo: Ciclo;
  cierreId: string;
  idsDeAjustes: string[];
  preparado: CierrePreparado;
  ajuste: AjusteEnInventarios;
  metodo: MetodoDelCierre;
  desglose: DesgloseDelCierre;
};

const filaDelCierre = (ciclo: Ciclo, fecha: string) => {
  const { id, localidadId, empresaId } = ciclo.instantanea();
  return { empresaId: empresaId.valor, cicloId: id.valor, localidadId, fecha, parcelaId: null, esReversa: false };
};

/**
 * Deja en el auxiliar lo que sale del ciclo: el deterioro con su propio origen y, en `liquidacion`, el resto del saldo
 * (lo que fue a Inventarios), para que el ciclo quede en cero.
 */
async function dejarLiquidacion(dependencias: DependenciasDeCierres, entrada: Entrada): Promise<void> {
  const { ciclo, cierreId, preparado } = entrada;
  const { saldoCentavos } = preparado.totales;
  const { deterioroCentavos } = preparado.liquidacion;
  const base = { ...filaDelCierre(ciclo, preparado.fecha), rubroId: null, origenId: cierreId };
  if (deterioroCentavos > 0)
    await dependencias.auxiliar.agregar({ ...base, origen: 'deterioro_del_ciclo', montoCentavos: -deterioroCentavos });
  if (saldoCentavos - deterioroCentavos !== 0)
    await dependencias.auxiliar.agregar({
      ...base,
      origen: 'liquidacion',
      montoCentavos: -(saldoCentavos - deterioroCentavos),
    });
}

/** Cada devengo de ajuste de la renta es un cargo (o su reversa) del ciclo, con la fecha del cierre; la baja a cero no mueve nada. */
async function dejarAjustesDeRenta(dependencias: DependenciasDeCierres, entrada: Entrada): Promise<void> {
  const { ciclo, preparado } = entrada;
  for (const ajuste of ajustesParaGuardar(entrada).filter((a) => a.montoCentavos !== 0))
    await dependencias.auxiliar.agregar({
      ...filaDelCierre(ciclo, preparado.fecha),
      rubroId: ajuste.rubroId,
      origen: 'ajuste_de_renta',
      origenId: ajuste.id,
      montoCentavos: ajuste.montoCentavos,
    });
}

function ajustesParaGuardar(entrada: Entrada): AjusteDeRentaNuevo[] {
  return entrada.preparado.ajustesDeRenta.map((ajuste, indice) => ({
    id: entrada.idsDeAjustes[indice] as string,
    ...{ contratoId: ajuste.contratoId, articuloId: ajuste.articuloId, rubroId: ajuste.rubroId as string },
    ...{ cantidad: ajuste.cantidad, cantidadPropuesta: ajuste.cantidadPropuesta, valorUnitario: ajuste.valorUnitario },
    montoCentavos: ajuste.montoCentavos,
    motivo: ajuste.motivo,
    porcentaje: ajuste.porcentaje,
  }));
}

function cierreNuevo(entrada: Entrada) {
  const { ciclo, cierreId, preparado, ajuste, metodo, desglose } = entrada;
  const { totales, liquidacion, fecha } = preparado;
  const { id, localidadId, empresaId } = ciclo.instantanea();
  const costoProvisionalCentavos =
    totales.costoRealCentavos - totales.perdidasCentavos - liquidacion.diferenciaCentavos;
  return {
    ...{ id: cierreId, empresaId: empresaId.valor, cicloId: id.valor, localidadId, fecha },
    totales: {
      costoRealCentavos: totales.costoRealCentavos,
      costoProvisionalCentavos,
      perdidasCentavos: totales.perdidasCentavos,
    },
    diferenciaCentavos: liquidacion.diferenciaCentavos,
    ajustadoCentavos: ajuste.absorbidoCentavos + ajuste.aResultadosCentavos,
    deterioroCentavos: liquidacion.deterioroCentavos,
    absorbidoCentavos: ajuste.absorbidoCentavos,
    aResultadosCentavos: ajuste.aResultadosCentavos,
    documentoAdicionalId: ajuste.documentoAdicionalId,
    documentoDeRebajaId: ajuste.documentoDeRebajaId,
    preciosDeReferencia: preciosGuardados(preparado),
    ...{ metodo, desglose },
    ajustesDeRenta: ajustesParaGuardar(entrada),
  };
}

function preciosGuardados(preparado: CierrePreparado): PrecioDeReferenciaDelCierre[] {
  return preparado.liquidacion.preciosUsados.map((usado) => ({
    articuloId: usado.articuloId,
    origen: usado.origen,
    precio: precioComoTexto(usado.precioEnMillonesimas),
  }));
}

/**
 * Guarda el cierre con sus ajustes de renta y deja en el auxiliar los ajustes y lo que sale del ciclo, que ya está
 * cerrado. Todo en la transacción del caso de uso.
 */
export async function guardarElCierre(dependencias: DependenciasDeCierres, entrada: Entrada): Promise<void> {
  await dependencias.repositorio.agregar(cierreNuevo(entrada));
  await dejarAjustesDeRenta(dependencias, entrada);
  await dejarLiquidacion(dependencias, entrada);
}
