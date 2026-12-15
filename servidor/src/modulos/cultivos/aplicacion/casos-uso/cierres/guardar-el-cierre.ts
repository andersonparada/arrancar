import type { Ciclo } from '../../../dominio/ciclo.js';
import type { AjusteEnInventarios } from './ajustar-en-inventarios.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';
import type { CierrePreparado } from './preparar-cierre.js';

type Entrada = { ciclo: Ciclo; cierreId: string; preparado: CierrePreparado; ajuste: AjusteEnInventarios };

async function dejarLiquidacion(dependencias: DependenciasDeCierres, entrada: Entrada): Promise<void> {
  const { ciclo, cierreId, preparado } = entrada;
  const { id, localidadId, empresaId } = ciclo.instantanea();
  if (preparado.totales.saldoCentavos === 0) return;
  await dependencias.auxiliar.agregar({
    ...{ empresaId: empresaId.valor, cicloId: id.valor, localidadId, fecha: preparado.fecha },
    ...{ rubroId: null, parcelaId: null, esReversa: false },
    origen: 'liquidacion',
    origenId: cierreId,
    montoCentavos: -preparado.totales.saldoCentavos,
  });
}

function cierreNuevo(entrada: Entrada) {
  const { ciclo, cierreId, preparado, ajuste } = entrada;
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
  };
}

/** Deja la fila de liquidación en el auxiliar (si hay saldo), cierra el ciclo y guarda el cierre. */
export async function guardarElCierre(dependencias: DependenciasDeCierres, entrada: Entrada): Promise<void> {
  await dejarLiquidacion(dependencias, entrada);
  entrada.ciclo.cerrar(entrada.preparado.fecha);
  await dependencias.ciclos.guardar(entrada.ciclo);
  await dependencias.repositorio.agregar(cierreNuevo(entrada));
}
